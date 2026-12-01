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
  speechRecognitionResult: '',
  speechRecognitionError: null,
  speechRecognitionStopTimer: null,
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
recognitions[0].emitEnd();
assert.equal(isListening(), false, 'The mic should return to idle when one phrase ends');

clickMic();
assert.equal(recognitions.length, 2, 'A second tap should start a fresh recognizer');
recognitions[1].emitResult('tiếp tục');
assert.equal(textInput.value, 'Ngày xưa xưa tiếp tục', 'The next phrase should append to the first');
recognitions[1].emitEnd();
assert.equal(isListening(), false);

clickMic();
assert.equal(recognitions.length, 3);
recognitions[2].emitResult('lượt thứ ba');
clickMic();
assert.equal(recognitions[2].stopCalled, true, 'Tapping during listening should request a graceful stop');
const [stopTimerId, stopFallback] = [...timers.entries()][0];
timers.delete(stopTimerId);
stopFallback();
assert.equal(recognitions[2].abortCalled, true, 'A stuck stop should abort and release the recognizer');
assert.equal(isListening(), false, 'A stuck stop should not leave the button in listening state');

clickMic();
assert.equal(recognitions.length, 4, 'The mic should work again after stop recovery');

console.log('ĐẠT: Micro chính nghe lặp lại, nối tiếp nội dung và tự thoát nếu phiên dừng bị treo.');
