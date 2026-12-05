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

const speechTextStart = app.indexOf('function getResultSpeechText()');
const speechTextEnd = app.indexOf('\nfunction speakResult()', speechTextStart);
assert(speechTextStart >= 0 && speechTextEnd > speechTextStart, 'Result speech text should be available');
const resultActions = [
  { textContent: 'Không bấm vào liên kết lạ.' },
  { textContent: 'Gọi ngân hàng theo số trên thẻ.' }
];
const resultContext = {
  currentResultIsSmsMessage: true,
  alertLevelText: { textContent: 'CÓ DẤU HIỆU ĐÁNG NGỜ' },
  explanationText: { textContent: 'Tin nhắn yêu cầu thao tác gấp.' },
  actionsList: { querySelectorAll: () => resultActions },
  safetyReminderText: { textContent: 'Không chia sẻ mã OTP.' }
};
vm.createContext(resultContext);
vm.runInContext(app.slice(speechTextStart, speechTextEnd), resultContext);
assert.match(resultContext.getResultSpeechText(), /Tổng đài 156/);
resultContext.alertLevelText.textContent = 'CHƯA THẤY DẤU HIỆU RÕ';
assert.doesNotMatch(resultContext.getResultSpeechText(), /Tổng đài 156/);
resultContext.alertLevelText.textContent = 'NGUY HIỂM CAO';
resultContext.currentResultIsSmsMessage = false;
assert.doesNotMatch(resultContext.getResultSpeechText(), /Tổng đài 156/);

const sourceHelperStart = app.indexOf('function prepareResultForMessageSource(');
const sourceHelperEnd = app.indexOf('\nfunction renderResult(', sourceHelperStart);
assert(sourceHelperStart >= 0 && sourceHelperEnd > sourceHelperStart, 'Source-specific result handling should be available');
const sourceContext = {};
vm.createContext(sourceContext);
vm.runInContext(app.slice(sourceHelperStart, sourceHelperEnd), sourceContext);
const messengerResult = sourceContext.prepareResultForMessageSource({
  explanation: 'Tin nhắn đáng ngờ. Hãy gọi tổng đài 156 để báo tin.',
  recommended_actions: ['Gọi tổng đài 156.', 'Hỏi con cháu.'],
  safety_reminder: 'Gọi đường dây nóng 156.'
}, false);
assert.doesNotMatch(JSON.stringify(messengerResult), /156|tổng đài|đường dây nóng/i);
assert.match(messengerResult.recommended_actions[0], /con cháu/i);
const smsResult = sourceContext.prepareResultForMessageSource({
  explanation: 'Tin nhắn đáng ngờ. Hãy gọi tổng đài 156 để báo tin.',
  recommended_actions: ['Gọi tổng đài 156.'],
  safety_reminder: 'Gọi đường dây nóng 156.'
}, true);
assert.match(smsResult.recommended_actions[0], /156/);

const smsResultStart = app.indexOf('function speakSmsDemoResult(');
const smsResultEnd = app.indexOf('\nfunction acceptSmsDemo()', smsResultStart);
assert(smsResultStart >= 0 && smsResultEnd > smsResultStart, 'SMS result voice flow should be available');
let spokenResult = '';
let repeatPrompt = null;
let voiceStatus = '';
let onSpeechEnd = null;
const smsResultContext = {
  isCurrentSmsVoiceFlow: (token, stage) => token === 7 && stage === 'analysis',
  hasNativeSpeechOutput: () => true,
  hasSpeechSynthesisSupport: () => false,
  getResultSpeechText: () => 'Phân tích thực tế. Gọi Tổng đài 156.',
  speakStaticText(text, onEnd) {
    spokenResult = text;
    onSpeechEnd = onEnd;
  },
  setSmsVoiceStatus(message) { voiceStatus = message; },
  cancelSmsVoiceFlow() {},
  smsVoiceRetryCount: 1,
  smsVoiceStage: 'analysis',
  SMS_REPEAT_QUESTION: 'Bạn có muốn nghe lại không?',
  speakSmsPrompt(...args) { repeatPrompt = args; }
};
vm.createContext(smsResultContext);
vm.runInContext(app.slice(smsResultStart, smsResultEnd), smsResultContext);
smsResultContext.speakSmsDemoResult(true, 7);
assert.equal(spokenResult, 'Phân tích thực tế. Gọi Tổng đài 156.');
assert.equal(voiceStatus, '', 'Native Android TTS should work without browser speechSynthesis');
onSpeechEnd();
assert.equal(smsResultContext.smsVoiceStage, 'repeat');
assert.deepEqual(repeatPrompt, ['Bạn có muốn nghe lại không?', 'repeat', 7]);

console.log('ĐẠT: Android dùng TextToSpeech gốc, trạng thái và nút dừng được đồng bộ.');
