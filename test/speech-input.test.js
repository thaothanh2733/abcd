const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync(require.resolve('../public/app.js'), 'utf8');
const sourceStart = app.indexOf('let nextAndroidSpeechRecognitionId = 0;');
const sourceEnd = app.indexOf('\nconst SMS_REPEAT_QUESTION', sourceStart);
assert(sourceStart >= 0 && sourceEnd > sourceStart, 'Speech input handlers should be present');

const recognitions = [];
class MockSpeechRecognition {
  constructor() {
    recognitions.push(this);
  }

  start() {
    this.started = true;
  }

  stop() {
    this.stopCalled = true;
  }

  abort() {
    this.abortCalled = true;
  }

  emitResult(transcript) {
    this.onresult({ results: [[{ transcript }]] });
  }

  emitEnd() {
    this.onend();
  }

  emitSpeechStart() {
    this.onspeechstart();
  }

  emitSpeechEnd() {
    this.onspeechend();
  }
}

const timers = new Map();
let nextTimerId = 0;
const buttonListeners = {};
const buttonClasses = new Set();
const speechInputBtn = {
  disabled: false,
  classList: {
    add(name) { buttonClasses.add(name); },
    remove(name) { buttonClasses.delete(name); },
    toggle(name, enabled) {
      if (enabled) buttonClasses.add(name);
      else buttonClasses.delete(name);
    }
  },
  addEventListener(name, listener) { buttonListeners[name] = listener; },
  setAttribute(name, value) { this[name] = value; }
};
const textInput = {
  value: '',
  focusCount: 0,
  focus() { this.focusCount += 1; },
  scrollIntoView() {}
};
const speechInputStatus = { textContent: '' };
const context = {
  window: {
    SpeechRecognition: MockSpeechRecognition,
    setTimeout(callback, delay) {
      const id = ++nextTimerId;
      timers.set(id, { callback, delay });
      return id;
    },
    clearTimeout(id) { timers.delete(id); }
  },
  speechInputBtn,
  speechInputStatus,
  textInput,
  speechRecognition: null,
  speechRecognitionEngine: null,
  speechRecognitionResult: '',
  speechRecognitionError: null,
  speechRecognitionStopTimer: null,
  speechRecognitionSilenceTimer: null,
  speechRecognitionHadResult: false,
  speechRecognitionSpeechDetected: false,
  speechRecognitionCooldownTimer: null,
  SPEECH_INPUT_REARM_DELAY: 350,
  SPEECH_INPUT_PAUSE_DELAY: 2500,
  followupRecognition: null,
  followupMicBtn: {
    classList: { remove() {} },
    setAttribute() {},
    textContent: ''
  },
  updateCharCount() {},
  stopSpeaking() {},
  console
};

vm.createContext(context);
vm.runInContext(app.slice(sourceStart, sourceEnd), context);
const clickMic = () => {
  if (!speechInputBtn.disabled) buttonListeners.click();
};
const runNextTimer = () => {
  const [id, timer] = [...timers.entries()][0];
  assert.notEqual(id, undefined, 'A timer should be pending');
  timers.delete(id);
  timer.callback();
};
const isListening = () => buttonClasses.has('is-listening');

clickMic();
assert.equal(recognitions.length, 1);
assert.equal(recognitions[0].continuous, true, 'The main mic should keep listening through short pauses');
recognitions[0].emitSpeechStart();
recognitions[0].emitSpeechEnd();
assert.equal([...timers.values()][0].delay, 2500, 'A pause should be allowed before silence stops recognition');
assert.equal(recognitions[0].stopCalled, undefined, 'Recognition should not stop as soon as speech ends');
recognitions[0].emitResult('Ngày xưa xưa');
assert.equal(textInput.value, 'Ngày xưa xưa', 'Transcription should appear while listening');
assert.equal([...timers.values()][0].delay, 2500, 'The 2.5 second pause should restart after the latest transcript');
runNextTimer();
assert.equal(recognitions[0].stopCalled, true, 'Silence should end the recognizer gracefully');
assert.equal(recognitions[0].abortCalled, undefined, 'Silence should not abort a healthy recognizer');
recognitions[0].emitEnd();
assert.equal(isListening(), false, 'The mic should return to idle after silence');
assert.match(speechInputStatus.textContent, /Đã ghi lại nội dung/);
assert.equal(speechInputBtn.disabled, true, 'The mic should briefly lock to prevent accidental double taps');
assert.equal([...timers.values()][0].delay, 350, 'Cooldown should be short (350ms) for elderly convenience');
clickMic();
assert.equal(recognitions.length, 1, 'A tap during cleanup must not start another session');
runNextTimer();
assert.equal(speechInputBtn.disabled, false);

clickMic();
assert.equal(recognitions.length, 2, 'A second tap should create a fresh recognition instance so browsers never stall');
recognitions[1].emitResult('tiếp tục');
assert.equal(textInput.value, 'Ngày xưa xưa tiếp tục', 'The next phrase should append to the first');
recognitions[1].emitEnd();
assert.equal(isListening(), false);
runNextTimer();

clickMic();
assert.equal(recognitions.length, 3);
recognitions[2].emitResult('lượt thứ ba');
clickMic();
assert.equal(recognitions[2].stopCalled, true, 'Tapping during listening should request a graceful stop');
runNextTimer();
assert.equal(recognitions[2].abortCalled, true, 'A stuck stop should abort and release the recognizer');
assert.equal(isListening(), false, 'A stuck stop should not leave the button in listening state');
runNextTimer();

clickMic();
assert.equal(recognitions.length, 4, 'A forced abort should use a fresh recognizer next time');
runNextTimer();
assert.equal(recognitions[3].stopCalled, true, 'No speech should also end gracefully first');
runNextTimer();
assert.equal(recognitions[3].abortCalled, true, 'An idle mic should release when no speech is detected');
assert.equal(isListening(), false);
assert.match(speechInputStatus.textContent, /Chưa nghe rõ giọng nói/);
assert.match(speechInputStatus.textContent, /chạm nút micro để thử lại/);
runNextTimer();

clickMic();
assert.equal(recognitions.length, 5, 'The mic should remain reusable after an empty attempt');
recognitions[4].emitSpeechStart();
recognitions[4].emitEnd();
assert.match(speechInputStatus.textContent, /Đã nghe thấy giọng nói nhưng chưa nhận ra chữ/);
runNextTimer();

const nativeBridgeCalls = [];
context.window.LaChanSpeech = {
  startRecognition(...args) { nativeBridgeCalls.push(['start', ...args]); },
  stopRecognition(...args) { nativeBridgeCalls.push(['stop', ...args]); },
  abortRecognition(...args) { nativeBridgeCalls.push(['abort', ...args]); }
};
const nativeRecognition = context.createSpeechRecognition();
assert.equal(nativeRecognition.constructor.name, 'AndroidSpeechRecognition');
assert.equal(nativeRecognition.lang, 'vi-VN');
let nativeTranscript = '';
let nativeEnded = false;
nativeRecognition.onresult = (event) => {
  nativeTranscript = event.results[0][0].transcript;
};
nativeRecognition.onend = () => { nativeEnded = true; };
nativeRecognition.start();
assert.deepEqual(nativeBridgeCalls[0], ['start', nativeRecognition.id, 'vi-VN', false]);
context.window.onLaChanAndroidSpeechEvent(nativeRecognition.id, 'result', 'xin chào');
context.window.onLaChanAndroidSpeechEvent(nativeRecognition.id, 'end');
assert.equal(nativeTranscript, 'xin chào', 'Native Android transcripts should reach the web input handlers');
assert.equal(nativeEnded, true, 'Native Android completion should finish the recognition session');

const clearPromptTimerStart = app.indexOf('function clearSmsVoicePromptEndTimer()');
const clearPromptTimerEnd = app.indexOf('\nfunction startSmsVoiceRecognition', clearPromptTimerStart);
const speakPromptStart = app.indexOf('function speakSmsPrompt(');
const speakPromptEnd = app.indexOf('\nfunction repeatSmsVoicePrompt', speakPromptStart);
assert(clearPromptTimerStart >= 0 && clearPromptTimerEnd > clearPromptTimerStart);
assert(speakPromptStart >= 0 && speakPromptEnd > speakPromptStart);

const promptTimers = new Map();
let nextPromptTimerId = 0;
const promptRecognitionCalls = [];
let promptCompletionCallback = null;
let promptStatus = '';
const promptContext = {
  window: {
    setTimeout(callback, delay) {
      const id = ++nextPromptTimerId;
      promptTimers.set(id, { callback, delay });
      return id;
    },
    clearTimeout(id) { promptTimers.delete(id); }
  },
  smsVoicePromptEndTimer: null,
  smsDemoDialog: { open: true },
  isCurrentSmsVoiceFlow: (token, stage) => token === 7 && stage === 'initial',
  setSmsVoiceStatus(message) { promptStatus = message; },
  hasNativeSpeechOutput: () => true,
  speakStaticText(text, callback) { promptCompletionCallback = callback; },
  startSmsVoiceRecognition(stage, token) {
    promptRecognitionCalls.push([stage, token]);
    promptStatus = 'Đang nghe. Nói CÓ hoặc KHÔNG.';
  }
};
vm.createContext(promptContext);
vm.runInContext(
  app.slice(clearPromptTimerStart, clearPromptTimerEnd) + '\n' +
    app.slice(speakPromptStart, speakPromptEnd),
  promptContext
);
promptContext.speakSmsPrompt('Bạn muốn kiểm tra không? Hãy nói CÓ hoặc KHÔNG.', 'initial', 7);
assert.equal(promptStatus, 'Đang đọc câu hỏi...');
assert.equal(promptTimers.size, 1, 'Android TTS should have a fallback timer if its completion callback is missing');
const [promptTimerId, promptTimer] = promptTimers.entries().next().value;
promptTimers.delete(promptTimerId);
promptTimer.callback();
assert.deepEqual(promptRecognitionCalls, [['initial', 7]]);
assert.equal(promptStatus, 'Đang nghe. Nói CÓ hoặc KHÔNG.');
promptCompletionCallback();
assert.equal(promptRecognitionCalls.length, 1, 'A late TTS callback must not start recognition twice');

console.log('ĐẠT: Micro, Android bridge, khoảng dừng và câu hỏi SMS có thể chuyển sang nghe.');
