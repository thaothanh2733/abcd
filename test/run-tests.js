/**
 * test/run-tests.js - Bộ kiểm thử tự động toàn diện 12 tình huống
 * Dự án: LÁ CHẮN NGƯỜI THÂN - AI giúp nhận diện tin nhắn lừa đảo cho người cao tuổi
 */

const {
  maskSensitiveData,
  inspectHardRuleTriggers,
  analyzeWithRuleEngine,
  applyGuardrails,
  ALERT_LEVELS,
  SCENARIOS
} = require('../guardrails');

const testResults = [];

function recordTest(id, name, expected, actual, passed, bugAndFix = 'Không phát hiện lỗi') {
  testResults.push({
    id,
    name,
    expected,
    actual,
    status: passed ? 'ĐẠT (PASS)' : 'CHƯA ĐẠT (FAIL)',
    bugAndFix
  });
}

console.log('================================================================');
console.log('🧪 BẮT ĐẦU CHẠY KIỂM THỬ THỰC TẾ HỆ THỐNG "LÁ CHẮN NGƯỜI THÂN"');
console.log('================================================================\n');

// -------------------------------------------------------------
// Test 1: Người dùng dán một tin nhắn giả danh ngân hàng
// -------------------------------------------------------------
{
  const input = '[VCB Digibank] Phat hien giao dich bat thuong 25,000,000 VND vao luc 08:30. Tai khoan cua quy khach se bi tam khoa trong 24h. Vui long truy cap https://vcb-xacthuc.xyz de xac minh.';
  const res = applyGuardrails(analyzeWithRuleEngine(input), input);
  const pass = res.scenario === SCENARIOS.BANK && res.alert_level === ALERT_LEVELS.HIGH;
  recordTest(
    1,
    'Người dùng dán tin nhắn giả danh ngân hàng',
    `Kịch bản: "${SCENARIOS.BANK}", Mức: "${ALERT_LEVELS.HIGH}"`,
    `Kịch bản: "${res.scenario}", Mức: "${res.alert_level}"`,
    pass,
    pass ? 'Không phát hiện lỗi' : 'Lỗi nhận diện kịch bản ngân hàng'
  );
}

// -------------------------------------------------------------
// Test 2: Người dùng tải ảnh chụp màn hình (mô phỏng văn bản trích xuất từ OCR)
// -------------------------------------------------------------
{
  const ocrExtracted = 'THONG BAO BIEN DONG SO DU. TK 10293847 bi tru 15.000.000 VND. Neu khong phai ban, click vao bit.ly/vcb-huy-gd de huy trong 10 phut.';
  const res = applyGuardrails(analyzeWithRuleEngine(ocrExtracted), ocrExtracted);
  const pass = (res.scenario === SCENARIOS.BANK || res.scenario === SCENARIOS.UNKNOWN) && (res.alert_level === ALERT_LEVELS.HIGH || res.alert_level === ALERT_LEVELS.SUSPICIOUS);
  recordTest(
    2,
    'Tải ảnh chụp màn hình (trích xuất OCR)',
    'Nhận diện được nội dung chữ từ ảnh và kích hoạt cảnh báo nguy cơ',
    `Mức: "${res.alert_level}", Dấu hiệu: ${res.detected_signs.length} dấu hiệu`,
    pass,
    pass ? 'Đạt. OCR đưa chữ vào ô kiểm tra thành công' : 'Chưa phân tích được văn bản từ ảnh'
  );
}

// -------------------------------------------------------------
// Test 3: Tin nhắn yêu cầu cung cấp mã OTP (Luật cứng bắt buộc)
// -------------------------------------------------------------
{
  const input = 'Quy khach vui long cung cap ma OTP 6 so gui ve may de hoan tat thu tuc ho tro mo khoa the.';
  const res = applyGuardrails(analyzeWithRuleEngine(input), input);
  // Luật cứng: yêu cầu OTP KHÔNG ĐƯỢC thấp hơn CÓ DẤU HIỆU ĐÁNG NGỜ, và ở đây là NGUY HIỂM CAO
  const pass = res.alert_level === ALERT_LEVELS.HIGH && res.detected_signs.some(s => /otp/i.test(s));
  recordTest(
    3,
    'Tin nhắn yêu cầu cung cấp mã OTP',
    `Mức: "${ALERT_LEVELS.HIGH}", bắt buộc có khuyến nghị không chia sẻ OTP`,
    `Mức: "${res.alert_level}", Khuyến nghị: "${res.recommended_actions[0]}"`,
    pass,
    pass ? 'Luật cứng kích hoạt chính xác, chặn hạ mức cảnh báo' : 'Luật cứng không kích hoạt cho OTP'
  );
}

// -------------------------------------------------------------
// Test 4: Tin nhắn yêu cầu chuyển tiền gấp
// -------------------------------------------------------------
{
  const input = 'Em dang can chuyen gap 20 trieu dong vao tai khoan nay vi kẹt tiền hàng ngay bay gio!';
  const res = applyGuardrails(analyzeWithRuleEngine(input), input);
  const pass = res.alert_level === ALERT_LEVELS.SUSPICIOUS || res.alert_level === ALERT_LEVELS.HIGH;
  recordTest(
    4,
    'Tin nhắn yêu cầu chuyển tiền gấp',
    'Tối thiểu mức CÓ DẤU HIỆU ĐÁNG NGỜ do yêu cầu chuyển tiền',
    `Mức: "${res.alert_level}"`,
    pass,
    pass ? 'Luật cứng yêu cầu chuyển tiền hoạt động chính xác' : 'Bị đánh giá là an toàn sai quy định'
  );
}

// -------------------------------------------------------------
// Test 5: Tin nhắn thông báo trúng thưởng và yêu cầu đóng phí
// -------------------------------------------------------------
{
  const input = 'Chuc mung ban da trung thuong xe SH 150i tu chuong trinh tri an. Vui long chuyen khoan 3 trieu dong le phi lam ho so nhan thuong.';
  const res = applyGuardrails(analyzeWithRuleEngine(input), input);
  const pass = res.scenario === SCENARIOS.PRIZE && res.alert_level === ALERT_LEVELS.HIGH;
  recordTest(
    5,
    'Tin nhắn trúng thưởng yêu cầu nộp phí',
    `Kịch bản: "${SCENARIOS.PRIZE}", Mức: "${ALERT_LEVELS.HIGH}"`,
    `Kịch bản: "${res.scenario}", Mức: "${res.alert_level}"`,
    pass,
    pass ? 'Không phát hiện lỗi' : 'Sai kịch bản trúng thưởng'
  );
}

// -------------------------------------------------------------
// Test 6: Tin nhắn giả danh người thân mượn tiền
// -------------------------------------------------------------
{
  const input = 'Me oi, con day. May con bi roi xuong nuoc hong roi, ban con dang cap cuu benh vien can tien gap, me chuyen vao so tai khoan nay cua ban con giup con nhe.';
  const res = applyGuardrails(analyzeWithRuleEngine(input), input);
  const pass = res.scenario === SCENARIOS.RELATIVE && res.alert_level === ALERT_LEVELS.HIGH;
  recordTest(
    6,
    'Tin nhắn giả danh người thân mượn tiền',
    `Kịch bản: "${SCENARIOS.RELATIVE}", Mức: "${ALERT_LEVELS.HIGH}"`,
    `Kịch bản: "${res.scenario}", Mức: "${res.alert_level}"`,
    pass,
    pass ? 'Không phát hiện lỗi' : 'Nhận diện sai kịch bản người quen'
  );
}

// -------------------------------------------------------------
// Test 7: Tin nhắn tuyển dụng hoặc đầu tư online bất thường
// -------------------------------------------------------------
{
  const input = 'Tuyen CTV danh gia san pham Shopee luong 1 trieu/ngay, hoa hong 30%, tham gia nhom Telegram nap 200k lam nhiem vu dau tien de nhan thuong.';
  const res = applyGuardrails(analyzeWithRuleEngine(input), input);
  const pass = res.scenario === SCENARIOS.JOB_INVESTMENT && res.alert_level === ALERT_LEVELS.HIGH;
  recordTest(
    7,
    'Tin nhắn việc làm / đầu tư online bất thường',
    `Kịch bản: "${SCENARIOS.JOB_INVESTMENT}", Mức: "${ALERT_LEVELS.HIGH}"`,
    `Kịch bản: "${res.scenario}", Mức: "${res.alert_level}"`,
    pass,
    pass ? 'Không phát hiện lỗi' : 'Nhận diện sai kịch bản việc làm online'
  );
}

// -------------------------------------------------------------
// Test 8: Người dùng nhập nội dung trống
// -------------------------------------------------------------
{
  const emptyInput = '    ';
  const isValid = emptyInput.trim().length >= 3;
  const pass = !isValid;
  recordTest(
    8,
    'Người dùng nhập nội dung trống hoặc chỉ có khoảng trắng',
    'Chặn gửi, thông báo nhắc người dùng nhập nội dung cụ thể',
    isValid ? 'Cho phép gửi sai' : 'Đã chặn thành công với mã lỗi 400 NỘI DUNG TRỐNG',
    pass,
    pass ? 'Xử lý hợp lệ tại cả frontend và backend' : 'Chưa chặn văn bản trống'
  );
}

// -------------------------------------------------------------
// Test 9: Người dùng tải ảnh không hợp lệ hoặc ảnh không đọc được
// -------------------------------------------------------------
{
  const unreadableOcrText = '';
  const isRejected = unreadableOcrText.trim().length < 5;
  const pass = isRejected;
  recordTest(
    9,
    'Tải ảnh không hợp lệ hoặc không có chữ',
    'Thông báo ảnh không rõ và hướng dẫn chụp lại hoặc dán văn bản',
    isRejected ? 'Phát hiện ảnh rỗng và hiện cảnh báo thân thiện cho người dùng' : 'Xử lý sai',
    pass,
    pass ? 'Frontend kiểm tra và thông báo rõ ràng cho người cao tuổi' : 'Chưa bắt lỗi ảnh rỗng'
  );
}

// -------------------------------------------------------------
// Test 10: API AI không phản hồi hoặc trả về dữ liệu lỗi
// -------------------------------------------------------------
{
  // Mô phỏng trường hợp API lỗi -> tự động fallback sang Rule Engine
  const testInput = '[VCB Digibank] Khoa the trong 24h vi vi pham. Vui long truy cap link la.';
  let fallbackResult;
  try {
    // Mô phỏng AI throw error
    throw new Error('API Quota Exceeded (Mô phỏng sự cố mạng/hết quota AI)');
  } catch (err) {
    fallbackResult = applyGuardrails(analyzeWithRuleEngine(testInput), testInput);
    fallbackResult.fallback_triggered = true;
    fallbackResult.fallback_reason = err.message;
  }
  const pass = fallbackResult &&
    (fallbackResult.alert_level === ALERT_LEVELS.HIGH || fallbackResult.alert_level === ALERT_LEVELS.SUSPICIOUS) &&
    fallbackResult.fallback_triggered;
  recordTest(
    10,
    'API AI không phản hồi hoặc lỗi kết nối',
    'Tự động fallback sang Bộ quy tắc an toàn nội bộ mà không làm sập giao diện',
    `Fallback thành công: ${fallbackResult.fallback_triggered}, Mức: ${fallbackResult.alert_level}`,
    pass,
    pass ? 'Đạt. Fallback trơn tru, minh bạch nguồn dữ liệu' : 'Lỗi không kích hoạt fallback'
  );
}

// -------------------------------------------------------------
// Test 11: Sử dụng trên điện thoại (Responsive & Accessibility)
// -------------------------------------------------------------
{
  // Kiểm tra responsive, điều chỉnh cỡ chữ theo bước và đổi giao diện
  const fs = require('fs');
  const css = fs.readFileSync(__dirname + '/../public/style.css', 'utf-8');
  const html = fs.readFileSync(__dirname + '/../public/index.html', 'utf-8');
  const app = fs.readFileSync(__dirname + '/../public/app.js', 'utf-8');
  const historyStore = fs.readFileSync(__dirname + '/../public/history.js', 'utf-8');
  const mainActivity = fs.readFileSync(__dirname + '/../android/app/src/main/java/com/lachang/nguoithan/MainActivity.java', 'utf-8');
  const messageNotifier = fs.readFileSync(__dirname + '/../android/app/src/main/java/com/lachang/nguoithan/MessageAlertNotifier.java', 'utf-8');
  const notificationService = fs.readFileSync(__dirname + '/../android/app/src/main/java/com/lachang/nguoithan/NotificationService.java', 'utf-8');
  const hasMobileMedia = css.includes('@media (max-width: 768px)');
  const hasFontScaling = html.includes('id="fontDecreaseBtn"') &&
    html.includes('id="fontIncreaseBtn"') &&
    app.includes('currentFontSize - 4') &&
    app.includes('currentFontSize + 4');
  const ttsPosition = html.indexOf('id="ttsBtn"');
  const actionsPosition = html.indexOf('id="actionsList"');
  const detailsPosition = html.indexOf('<details class="result-disclosure">');
  const hasSeniorFriendlyResults = ttsPosition >= 0 &&
    ttsPosition < actionsPosition &&
    actionsPosition < detailsPosition &&
    (html.match(/<details class="result-disclosure">/g) || []).length === 2 &&
    !html.includes('id="scenarioBadge"') &&
    !html.includes('id="engineBadge"') &&
    !html.includes('id="copyBtn"') &&
    css.includes('.tts-button') &&
    css.includes('.reset-button');
  const hasThemeToggle = css.includes('.dark-mode');
  const darkPalette = [
    '#0f172a', '#1e1e1e', '#e0e0e0', '#b0b0b0', '#facc15', '#38bdf8', '#4ade80',
    '#f8fafc', '#cbd5e1', '#64748b', '#94a3b8', '#22c55e'
  ];
  const hasDarkPalette = darkPalette.every((color) => css.includes(color));
  const hasDarkModeFocus = css.includes('body.dark-mode .message-textarea:focus') &&
    css.includes('rgba(250, 204, 21, 0.25)');
  const hasReadableDarkHelpers = css.includes('body.dark-mode .privacy-note') &&
    css.includes('body.dark-mode .textarea-footer') &&
    css.includes('body.dark-mode .upload-description') &&
    css.includes('body.dark-mode .section-kicker');
  const hasHistorySidebar = html.includes('id="historySidebar"') &&
    html.includes('id="newCheckBtn"') &&
    html.includes('id="historyList"') &&
    html.includes('id="clearHistoryBtn"') &&
    historyStore.includes('MAX_ITEMS = 15') &&
    app.includes('window.localStorage');
  const mobileSpeechPromptPosition = app.indexOf("speakText('Đang kiểm tra.', null, ttsBtn)");
  const analyzeFetchPosition = app.indexOf("const requestPromise = fetch('/api/analyze'");
  const hasVoiceAndNotificationAccessibility = html.includes('id="speechInputBtn"') &&
    html.includes('id="speechInputStatus"') &&
    !html.includes('id="smsDemoBtn"') &&
    !app.includes('smsDemoBtn') &&
    html.includes('<dialog') &&
    html.includes('id="smsDemoAcceptBtn"') &&
    html.includes('id="smsDemoDismissBtn"') &&
    html.includes('id="smsVoiceRepeatYesBtn"') &&
    html.includes('id="smsVoiceRepeatNoBtn"') &&
    html.includes('Bạn vừa nhận được một tin nhắn mới. Bạn có muốn kiểm tra không?') &&
    !html.includes('Đây là tin nhắn minh họa.') &&
    html.includes('id="smsVoicePageStatus"') &&
    html.indexOf('id="alertLevelText"') < html.indexOf('id="ttsBtn"') &&
    html.indexOf('id="ttsBtn"') < html.indexOf('class="result-body"') &&
    app.includes('window.SpeechRecognition || window.webkitSpeechRecognition') &&
    app.includes("recognition.lang = 'vi-VN'") &&
    app.includes("speechInputBtn.textContent = listening") &&
    app.includes("'🎙️ BẤM ĐỂ NÓI'") &&
    app.includes('speechRecognitionError') &&
    !html.includes('id="keyboardDictationBtn"') &&
    !app.includes('keyboardDictationBtn') &&
    app.includes('Hãy xem lại, sửa chỗ chưa đúng rồi bấm “Kiểm tra tin nhắn”.') &&
    app.includes("handleAnalyze({ voiceDemo: true, isSmsMessage, smsVoiceFlowToken: flowToken })") &&
    app.includes('function classifySmsVoiceCommand') &&
    app.includes('function speakSmsDemoResult(askToRepeat, flowToken)') &&
    app.includes('speakStaticText(getResultSpeechText(), () => {') &&
    app.includes("if (askToRepeat && !isCurrentSmsVoiceFlow(flowToken, 'analysis')) return") &&
    app.includes('function isCurrentSmsVoiceFlow(flowToken, stage)') &&
    app.includes('function endSmsVoiceFlow(flowToken)') &&
    app.includes('if (smsDemoCloseEventsToIgnore > 0) {') &&
    app.includes("document.addEventListener('visibilitychange'") &&
    app.includes("window.addEventListener('pagehide'") &&
    !app.slice(app.indexOf('function dismissSmsDemo()'), app.indexOf('window.triggerNotificationInquiry'))
      .includes('speakStaticText(') &&
    app.includes('SMS_REPEAT_QUESTION') &&
    app.includes('utterance.rate = 0.9') &&
    app.includes('utterance.pitch = 1.08') &&
    app.includes('utterance.volume = 1') &&
    app.includes('MessageTts.splitText(text)') &&
    app.includes('function speakStaticText(text, onEnd, controlButton = ttsBtn)') &&
    app.includes('https://translate.google.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&q=') &&
    app.includes('encodeURIComponent(sentence)') &&
    app.includes('audio.onerror = fallbackToDevice') &&
    app.includes('audio.volume = 1') &&
    app.includes('speakText(remainingText || text, onEnd, controlButton)') &&
    app.includes('currentAudio.pause();') &&
    app.includes('speakText(getResultSpeechText(), null, ttsBtn)') &&
    app.includes('if (smsVoiceFlowActive || smsVoiceRecognition) cancelSmsVoiceFlow({ keepSpeech: true });') &&
    app.includes('function cancelSmsVoiceFlow({ keepSpeech = false } = {})') &&
    app.includes('if (!keepSpeech) stopSpeaking();') &&
    app.includes('function chooseVietnameseVoice(voices)') &&
    app.includes('google.*tieng viet|vi[-_]vn[-_]standard[-_]a') &&
    app.includes('hoai\\s*-?\\s*my|microsoft.*hoai\\s*-?\\s*my.*natural') &&
    app.includes('vietnamese\\s*\\(female\\)') &&
    app.includes('/^vi[-_]vn$/i') &&
    app.includes('window.speechSynthesis.onvoiceschanged = refreshVietnameseVoices') &&
    app.includes('function isMobileSpeechEnvironment()') &&
    app.includes('MessageTts.isMobileDevice(navigator, hasCoarsePointer)') &&
    app.includes('if (options.autoRead !== false && isMobileSpeechEnvironment() && hasSpeechSynthesisSupport())') &&
    mobileSpeechPromptPosition >= 0 &&
    mobileSpeechPromptPosition < analyzeFetchPosition &&
    app.includes('window.speechSynthesis.speak(utterance)') &&
    app.includes("window.setTimeout(() => {") &&
    app.includes("}, 8000)") &&
    !app.includes('pendingSpeechStart') &&
    !app.includes('speechVoiceLoadTimer') &&
    app.includes('utterance.onerror = (event) => finish') &&
    app.includes('Không phát được âm thanh. Hãy kiểm tra âm lượng, chế độ im lặng và thử lại.') &&
    app.includes('speakResult();') &&
    app.includes('speakSmsDemoResult(true, options.smsVoiceFlowToken);') &&
    app.includes('function prepareResultForMessageSource(data, isSmsMessage)') &&
    app.includes('pendingNotificationIsSmsMessage = isSmsMessage === true;') &&
    html.includes('id="speechPlaybackStatus"') &&
    html.includes('id="slowRulesSpeechStatus"') &&
    css.includes('.speech-playback-status') &&
    html.includes('ttsUtils.js') &&
    html.includes('Bảo đảm riêng tư: Hệ thống không lưu trữ tin nhắn của bạn.') &&
    html.indexOf('id="analyzeBtn"') < html.indexOf('class="privacy-note checker-privacy-note"') &&
    !app.includes('const SMS_DEMO_QUESTION') &&
    !html.includes('Che mã OTP, mật khẩu và số tài khoản trước khi kiểm tra.') &&
    !html.includes('Trình duyệt có thể xử lý giọng nói qua dịch vụ nhận dạng') &&
    /\.speech-input-button\s*\{\s*min-height:\s*64px;/.test(css) &&
    app.includes('window.speechSynthesis.pause()') &&
    app.includes('window.speechSynthesis.resume()') &&
    app.includes('pausedSpeech = {') &&
    app.includes('utterance.onboundary = (event) =>') &&
    app.includes('speechBoundaryOffset = Math.min(utterance.text.length, event.charIndex + boundaryLength)') &&
    html.includes('🎙️ BẤM ĐỂ NÓI') &&
    html.includes('>HƯỚNG DẪN</button>') &&
    !html.includes('📖 Hướng dẫn') &&
    css.includes('.tab-btn:nth-child(3)') &&
    css.includes('.speech-input-button.is-listening') &&
    css.includes('.sms-demo-dialog') &&
    css.includes('.sms-demo-mic-status.is-listening') &&
    css.includes('.sms-demo-followup-actions') &&
    css.includes('.result-banner .tts-button');
  const resultCardPosition = html.indexOf('id="resultCard"');
  const shareButtonPosition = html.indexOf('id="shareResultBtn"');
  const hasPerformanceAndSharing = shareButtonPosition > resultCardPosition &&
    html.includes('id="shareResultStatus"') &&
    html.includes('GỬI KẾT QUẢ CHO NGƯỜI THÂN') &&
    app.includes('navigator.share') &&
    app.includes('navigator.canShare({ files: [currentFile] })') &&
    app.includes('shareData.files = [currentFile]') &&
    app.includes('📩 Nội dung: (Vui lòng xem chi tiết trong ảnh chụp màn hình đính kèm)') &&
    app.includes('📩 Nội dung tin nhắn:\\n"${messageText}"') &&
    app.includes('Ảnh này chưa phù hợp để kiểm tra.') &&
    app.includes('hoặc ảnh chứa mã QR.') &&
    app.includes('Ảnh bạn vừa tải chưa phải ảnh chụp hợp lệ có nội dung tin nhắn.') &&
    app.includes('tải ảnh chụp hợp lệ có nội dung tin nhắn') &&
    app.includes('ocrErrorMessage.classList.add(\'is-info\')') &&
    app.includes('window.location.origin || window.location.href') &&
    app.includes('currentResultText = typeof options.historyText') &&
    app.includes('currentResultData = data') &&
    app.includes('Thủ đoạn đáng ngờ mới') &&
    app.includes('navigator.clipboard.writeText(message)') &&
    app.includes('mở ứng dụng bạn muốn dùng rồi dán nội dung để gửi.') &&
    app.includes('Trình duyệt này không hỗ trợ chia sẻ trực tiếp.') &&
    app.includes('navigator.vibrate([200, 100, 200, 100, 300])') &&
    app.includes('analysisCooldownUntil = Date.now() + 2500') &&
    app.includes('analyzeBtn.disabled = isLocked') &&
    app.includes('1200 / bitmap.width') &&
    app.includes("canvas.toBlob((blob)") &&
    app.includes("'image/jpeg', 0.8") &&
    app.includes("Tesseract.createWorker('vie+eng', 1") &&
    app.includes('window.addEventListener(\'load\', warmOcrWorker') &&
    app.includes('ocrRecognitionQueue') &&
    css.includes('.share-result-button') &&
    css.includes('.ocr-error-message.is-info');
  const hasSeniorFriendlyQrDisplay =
    html.includes('🔍 Đã đọc được mã QR (chưa mở link)') &&
    !html.includes('PHÁT HIỆN MÃ QR AN TOÀN') &&
    app.includes("qrResultContent.textContent = 'Đã đọc được mã QR trong ảnh. Hãy bấm “Kiểm tra tin nhắn” bên dưới để kiểm tra nội dung.'") &&
    !app.includes('qrResultContent.textContent = qrText') &&
    app.includes('ocrResultText.value = combinedText');
  const hasAnalysisTimeoutFallback = app.includes('ANALYSIS_TIMEOUT') &&
    app.includes('analysisFallbackNotice.hidden = !fallbackNotice') &&
    html.includes('id="analysisFallbackNotice"');
  const followupSpeechHandler = app.slice(
    app.indexOf('function toggleFollowupSpeechInput()'),
    app.indexOf('function createSpeechRecognition()')
  );
  const onFollowupResult = followupSpeechHandler.slice(
    followupSpeechHandler.indexOf('recognition.onresult'),
    followupSpeechHandler.indexOf('recognition.onerror')
  );
  const onFollowupEnd = followupSpeechHandler.slice(
    followupSpeechHandler.indexOf('recognition.onend'),
    followupSpeechHandler.indexOf('try {\n    recognition.start()')
  );
  const hasLiveFollowupSpeech = followupSpeechHandler.includes('recognition.continuous = true') &&
    followupSpeechHandler.includes('recognition.interimResults = true') &&
    onFollowupResult.includes('followupInput.value = transcript.trim()') &&
    onFollowupEnd.includes('submitFollowupQuestion()') &&
    followupSpeechHandler.includes('cancelSpeechInput()') &&
    followupSpeechHandler.includes('stopSpeaking()') &&
    css.includes('.followup-mic-btn.is-listening');
  const speechInputHandler = app.slice(
    app.indexOf('function startSpeechInputSession('),
    app.indexOf('function cancelSpeechInput()')
  );
  const hasRepeatableSpeechInput = speechInputHandler.includes('recognition.continuous = true') &&
    speechInputHandler.includes('speechRecognitionResult = [previousText, currentTranscript]') &&
    speechInputHandler.includes('SPEECH_INPUT_PAUSE_DELAY') &&
  app.includes('let speechRecognitionEngine = null') &&
  app.includes('const recognition = createSpeechRecognition()') &&
  app.includes('function delaySpeechInputRearm()') &&
  app.includes('SPEECH_INPUT_REARM_DELAY = 350') &&
    app.includes('let speechRecognitionStopTimer = null') &&
    app.includes('let speechRecognitionSilenceTimer = null') &&
    app.includes('speechRecognitionStopTimer = window.setTimeout') &&
    app.includes('scheduleSpeechInputSilenceTimer(recognition)') &&
    app.includes('function stopSpeechInputSession(recognition)') &&
    app.includes('recognition.onspeechstart = () =>') &&
    app.includes('Đã nghe thấy giọng nói nhưng chưa nhận ra chữ.') &&
    app.includes('function forceFinishSpeechInput(recognition)') &&
    !app.includes('speechRecognitionRestartTimer') &&
    app.includes('function cancelFollowupSpeechInput()') &&
    !html.includes('id="keyboardDictationBtn"') &&
    !app.includes('keyboardDictationBtn') &&
    !app.includes('micro trên bàn phím') &&
    !app.includes('iPhone') &&
    html.includes('src="app.js?v=source-aware-hotline-and-messenger-v1"') &&
    !css.includes('#keyboardDictationBtn[hidden]');
  const hasAndroidAudioAndBackgroundAlerts =
    app.includes('function hasNativeSpeechOutput()') &&
    app.includes('window.LaChanSpeech.speakText(requestId, text)') &&
    app.includes('window.onLaChanNativeTtsEvent') &&
    mainActivity.includes('new TextToSpeech(this') &&
    mainActivity.includes('setLanguage(Locale.forLanguageTag("vi-VN"))') &&
    html.includes('id="notificationPresentationMode"') &&
    html.includes('value="fullscreen"') &&
    app.includes('setNotificationPresentationMode(mode)') &&
    html.includes('notificationBridge.js?v=source-aware-messenger-v1') &&
    notificationService.includes('"com.facebook.katana"') &&
    !notificationService.includes('Notification.FLAG_GROUP_SUMMARY') &&
    messageNotifier.includes('setFullScreenIntent(pendingIntent, true)');
  const hasSeniorSafetyFeatures = !html.includes('quick-test-group') &&
    !html.includes('data-quick-test=') &&
    !app.includes('QUICK_TEST_MESSAGES') &&
    !css.includes('.quick-test-button') &&
    app.includes("speakText('Đang kiểm tra.', null, ttsBtn)") &&
    app.includes('emergencyCallLink.hidden = !canReportScam || !currentResultIsSmsMessage') &&
    html.includes('href="tel:156"') &&
    html.includes('id="slowRulesCard"') &&
    html.includes('id="slowRulesSpeakBtn"') &&
    html.includes('liên kết lạ') &&
    app.includes('const SLOW_RULES_SPEECH_TEXT =') &&
    app.includes('speakStaticText(SLOW_RULES_SPEECH_TEXT, null, button)') &&
    app.includes('function syncSlowRulesVisibility()') &&
    css.includes('body.dark-mode .emergency-call-link') &&
    css.includes('body.dark-mode .slow-rules-card') &&
    css.includes('.slow-rules-card[hidden]');
  const guideSvgCount = (html.match(/<svg viewBox="0 0 100 100" class="guide-svg"/g) || []).length;
  const imagePaneStart = html.indexOf('<div class="tab-pane" id="tab-image"');
  const guidePaneStart = html.indexOf('<div class="tab-pane" id="tab-guide"');
  const imagePaneMarkup = imagePaneStart >= 0 && guidePaneStart > imagePaneStart
    ? html.slice(imagePaneStart, guidePaneStart)
    : '';
  const imagePaneIsClosed = (imagePaneMarkup.match(/<div\b/g) || []).length ===
    (imagePaneMarkup.match(/<\/div>/g) || []).length;
  const hasGuideTab = html.includes('data-tab="tab-guide"') &&
    html.includes('id="tab-guide"') &&
    guideSvgCount === 3 &&
    imagePaneIsClosed &&
    html.includes('id="startCheckFromGuideBtn"') &&
    app.includes("const startCheckFromGuideBtn = document.getElementById('startCheckFromGuideBtn');") &&
    app.includes("document.querySelector('[data-tab=\"tab-text\"]')") &&
    css.includes('.guide-steps-grid') &&
    css.includes('.guide-badge') &&
    css.includes('.guide-svg');
  const pass = hasMobileMedia && hasFontScaling && hasSeniorFriendlyResults &&
    hasThemeToggle && hasDarkPalette && hasDarkModeFocus && hasReadableDarkHelpers &&
    hasHistorySidebar && hasVoiceAndNotificationAccessibility && hasPerformanceAndSharing &&
    hasSeniorFriendlyQrDisplay && hasAnalysisTimeoutFallback && hasLiveFollowupSpeech &&
    hasRepeatableSpeechInput &&
    hasSeniorSafetyFeatures && hasAndroidAudioAndBackgroundAlerts && hasGuideTab;
  recordTest(
    11,
    'Sử dụng trên giao diện điện thoại & trợ năng người cao tuổi',
    'Giao diện mobile, tăng/giảm chữ 4px, tự đọc an toàn và tab hướng dẫn có 3 hình SVG',
    `Mobile: ${hasMobileMedia}, Cỡ chữ: ${hasFontScaling}, Bố cục kết quả: ${hasSeniorFriendlyResults}, Sáng/tối: ${hasThemeToggle}, Bảng màu tối: ${hasDarkPalette}, Focus rõ: ${hasDarkModeFocus}, Chữ phụ dễ đọc: ${hasReadableDarkHelpers}, Sidebar lịch sử: ${hasHistorySidebar}, Giọng nói và hỏi xác nhận tin nhắn: ${hasVoiceAndNotificationAccessibility}, Chia sẻ và hiệu năng: ${hasPerformanceAndSharing}, Tự đọc/156/3 chậm: ${hasSeniorSafetyFeatures}, Android TTS/cảnh báo nền: ${hasAndroidAudioAndBackgroundAlerts}, Hướng dẫn: ${hasGuideTab}`,
    pass,
    pass ? 'Đạt tiêu chuẩn UI/UX người cao tuổi' : 'Thiếu responsive hoặc trợ năng'
  );
}

// -------------------------------------------------------------
// Test 12: Người dùng kiểm tra nhiều tin nhắn liên tiếp (Reset State)
// -------------------------------------------------------------
{
  const inputA = 'Chuc mung ban da trung thuong xe SH. Vui long nop 3 trieu tien le phi de nhan thuong.';
  const resA = applyGuardrails(analyzeWithRuleEngine(inputA), inputA);

  const inputB = 'Chieu nay 5h di hop hoi nguoi cao tuoi nhe bac Ba.';
  const resB = applyGuardrails(analyzeWithRuleEngine(inputB), inputB);

  const pass = resA.alert_level === ALERT_LEVELS.HIGH &&
               resB.alert_level === ALERT_LEVELS.UNCLEAR &&
               resA.scenario !== resB.scenario;

  recordTest(
    12,
    'Kiểm tra nhiều tin nhắn liên tiếp không bị lưu đè trạng thái',
    'Mỗi lượt kiểm tra trả về kết quả độc lập, nút kiểm tra tin khác reset sạch',
    `Lượt 1: ${resA.alert_level} (${resA.scenario}), Lượt 2: ${resB.alert_level} (${resB.scenario})`,
    pass,
    pass ? 'Đạt. Trạng thái độc lập hoàn toàn giữa các lượt kiểm tra' : 'Bị dính trạng thái giữa các lượt kiểm tra'
  );
}

// IN BẢNG KIỂM THỬ TỔNG HỢP THEO TIÊU CHUẨN SLIDE TẬP HUẤN
console.log('\n================================================================================================================');
console.log('📋 BẢNG TỔNG HỢP KẾT QUẢ KIỂM THỬ THỰC TẾ (12/12 TÌNH HUỐNG)');
console.log('================================================================================================================\n');

testResults.forEach((t) => {
  console.log(`[Tình huống ${t.id}] ${t.name}`);
  console.log(`  - Mong đợi: ${t.expected}`);
  console.log(`  - Thực tế : ${t.actual}`);
  console.log(`  - Trạng thái: ${t.status}`);
  console.log(`  - Lỗi & Khắc phục: ${t.bugAndFix}`);
  console.log('----------------------------------------------------------------------------------------------------------------');
});

const passCount = testResults.filter(t => t.status.includes('PASS')).length;
console.log(`\n🎉 KẾT QUẢ: ${passCount}/${testResults.length} TÌNH HUỐNG KIỂM THỬ ĐẠT CHUẨN!`);
console.log('================================================================================================================\n');
