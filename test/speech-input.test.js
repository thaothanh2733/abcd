const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync(require.resolve('../public/app.js'), 'utf8');
const sourceStart = app.indexOf('function createSpeechRecognition()');
const sourceEnd = app.indexOf('\nconst SMS_DEMO_QUESTION', sourceStart);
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
}

const timers = new Map();
let nextTimerId = 0;
const buttonListeners = {};
const buttonClasses = new Set();
const speechInputBtn = {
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
  focus() {},
  scrollIntoView() {}
};
const speechInputStatus = { textContent: '' };
const context = {
  window: {
    SpeechRecognition: MockSpeechRecognition,
    setTimeout(callback) {
      const id = ++nextTimerId;
      timers.set(id, callback);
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
const clickMic = () => buttonListeners.click();
const isListening = () => buttonClasses.has('is-listening');

clickMic();
assert.equal(recognitions.length, 1);
assert.equal(recognitions[0].continuous, false, 'Each tap should create a finite listening session');
recognitions[0].emitResult('Ngày xưa xưa');
assert.equal(textInput.value, 'Ngày xưa xưa', 'Transcription should appear while listening');
const [silenceTimerId, silenceFallback] = [...timers.entries()][0];
timers.delete(silenceTimerId);
silenceFallback();
assert.equal(recognitions[0].stopCalled, true, 'Silence should end the recognizer gracefully');
assert.equal(recognitions[0].abortCalled, undefined, 'Silence should not abort a healthy recognizer');
recognitions[0].emitEnd();
assert.equal(isListening(), false, 'The mic should return to idle after silence');
assert.match(speechInputStatus.textContent, /Đã ghi lại nội dung/);

clickMic();
assert.equal(recognitions.length, 1, 'A second tap should reuse Safari’s ended recognition engine');
recognitions[0].emitResult('tiếp tục');
assert.equal(textInput.value, 'Ngày xưa xưa tiếp tục', 'The next phrase should append to the first');
recognitions[0].emitEnd();
assert.equal(isListening(), false);

clickMic();
assert.equal(recognitions.length, 1);
recognitions[0].emitResult('lượt thứ ba');
clickMic();
assert.equal(recognitions[0].stopCalled, true, 'Tapping during listening should request a graceful stop');
const [stopTimerId, stopFallback] = [...timers.entries()][0];
timers.delete(stopTimerId);
stopFallback();
assert.equal(recognitions[0].abortCalled, true, 'A stuck stop should abort and release the recognizer');
assert.equal(isListening(), false, 'A stuck stop should not leave the button in listening state');

clickMic();
assert.equal(recognitions.length, 2, 'A forced abort should use a fresh recognizer next time');
const [idleTimerId, idleFallback] = [...timers.entries()][0];
timers.delete(idleTimerId);
idleFallback();
assert.equal(recognitions[1].stopCalled, true, 'No speech should also end gracefully first');
const [emptyStopTimerId, emptyStopFallback] = [...timers.entries()][0];
timers.delete(emptyStopTimerId);
emptyStopFallback();
assert.equal(recognitions[1].abortCalled, true, 'An idle mic should release when no speech is detected');
assert.equal(isListening(), false);
assert.match(speechInputStatus.textContent, /Chưa nghe thấy giọng nói/);

clickMic();
assert.equal(recognitions.length, 3, 'The mic should remain reusable after an empty attempt');
recognitions[2].emitSpeechStart();
recognitions[2].emitEnd();
assert.match(speechInputStatus.textContent, /Safari đã phát hiện giọng nói nhưng không tạo được chữ/);

console.log('ĐẠT: Micro phân biệt được mở micro, phát hiện giọng nói và nhận dạng thành chữ.');
