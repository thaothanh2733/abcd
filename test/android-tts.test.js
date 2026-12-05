const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync(require.resolve('../public/app.js'), 'utf8');
const sourceStart = app.indexOf('function getSpeechButtonDefaultLabel(');
const sourceEnd = app.indexOf('\nfunction resetFollowupState()', sourceStart);
assert(sourceStart >= 0 && sourceEnd > sourceStart, 'Speech playback handlers should be present');

const bridgeCalls = [];
const makeButton = () => {
  const classes = new Set();
  return {
    textContent: '',
    classes,
    classList: {
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); }
    },
    setAttribute() {}
  };
};

const ttsBtn = makeButton();
const slowRulesSpeakBtn = makeButton();
const followupTtsBtn = makeButton();
const speechPlaybackStatus = { textContent: '' };
const slowRulesSpeechStatus = { textContent: '' };
const context = {
  window: {
    LaChanSpeech: {
      speakText(requestId, text) { bridgeCalls.push(['speak', requestId, text]); },
      stopText(requestId) { bridgeCalls.push(['stop', requestId]); }
    },
    clearTimeout() {}
  },
  navigator: {},
  ttsBtn,
  slowRulesSpeakBtn,
  followupTtsBtn,
  speechPlaybackStatus,
  slowRulesSpeechStatus,
  currentAudio: null,
  currentAudioFallback: null,
  audioQueue: [],
  audioQueueIndex: 0,
  audioPlaybackToken: 0,
  speechStartTimer: null,
  isSpeechActive: false,
  activeSpeechButton: null,
  currentUtterance: null,
  isSpeechPaused: false,
  pausedSpeech: null,
  currentSpeechOnEnd: null,
  speechBoundaryOffset: 0,
  activeNativeTtsRequestId: null,
  nativeTtsRequestSequence: 0,
  console
};

vm.createContext(context);
vm.runInContext(app.slice(sourceStart, sourceEnd), context);

let completed = false;
assert.equal(context.speakText('Kết quả cảnh báo.', () => { completed = true; }, ttsBtn), true);
const requestId = context.activeNativeTtsRequestId;
assert.equal(bridgeCalls[0][0], 'speak');
assert.equal(bridgeCalls[0][1], requestId);
assert.equal(bridgeCalls[0][2], 'Kết quả cảnh báo.');
assert.equal(ttsBtn.textContent, '⏹️ DỪNG ĐỌC');

context.window.onLaChanNativeTtsEvent(requestId, 'start');
assert.equal(ttsBtn.classes.has('speaking'), true);
context.window.onLaChanNativeTtsEvent(requestId, 'end');
assert.equal(completed, true, 'Native TTS completion should invoke the caller callback');
assert.equal(context.isSpeechActive, false);

context.speakText('Đọc lại.', null, ttsBtn);
const stoppedRequestId = context.activeNativeTtsRequestId;
context.stopSpeaking();
assert.deepEqual(bridgeCalls[bridgeCalls.length - 1], ['stop', stoppedRequestId]);

console.log('ĐẠT: Android dùng TextToSpeech gốc, trạng thái và nút dừng được đồng bộ.');
