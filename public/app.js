/**
 * app.js - Logic giao diện và xử lý kiểm tra tin nhắn
 * Dự án: LÁ CHẮN NGƯỜI THÂN - AI giúp nhận diện tin nhắn lừa đảo cho người cao tuổi
 */

// ==========================================================================
// KHỞI TẠO BIẾN VÀ ELEMENT DOM
// ==========================================================================
let currentFile = null;
let currentPreviewUrl = null;
let currentExtractedText = '';
let currentResultText = '';
let currentResultData = null;
let currentResultIsSmsMessage = false;
let preferredVietnameseVoice = null;
let currentAudio = null;
let currentAudioFallback = null;
let audioQueue = [];
let audioQueueIndex = 0;
let audioPlaybackToken = 0;
let nativeTtsRequestSequence = 0;
let activeNativeTtsRequestId = null;
let speechStartTimer = null;
let isSpeechActive = false;
let activeSpeechButton = null;
let currentUtterance = null;
let isSpeechPaused = false;
let pausedSpeech = null;
let currentSpeechOnEnd = null;
let speechBoundaryOffset = 0;
let speechRecognition = null;
let speechRecognitionEngine = null;
let speechRecognitionResult = '';
let speechRecognitionError = null;
let speechRecognitionStopTimer = null;
let speechRecognitionSilenceTimer = null;
let speechRecognitionHadResult = false;
let speechRecognitionSpeechDetected = false;
let speechRecognitionCooldownTimer = null;
const SPEECH_INPUT_REARM_DELAY = 350;
const SPEECH_INPUT_PAUSE_DELAY = 2500;
let followupRecognition = null;
let followupRequestSequence = 0;
let followupRequestInProgress = false;
let followupAbortController = null;
let smsVoiceRecognition = null;
let smsVoiceStage = null;
let smsVoiceCommand = null;
let smsVoiceError = null;
let smsVoiceRetryCount = 0;
let smsVoiceFlowActive = false;
let smsVoiceFlowToken = 0;
let smsVoicePromptEndTimer = null;
let smsDemoCloseEventsToIgnore = 0;
let pendingNotificationContent = null;
let pendingNotificationSender = null;
let pendingNotificationIsSmsMessage = false;
let isServerOnline = false;
const SLOW_RULES_SPEECH_TEXT = 'Nguyên tắc 3 chậm khi nhận tin lạ: Một, chậm lại: không vội làm theo, không hoảng sợ. Hai, chậm bấm: không bấm vào liên kết lạ, không gửi mã OTP. Ba, chậm chuyển: luôn gọi điện thoại cho con cháu trước khi chuyển tiền. Mẹo gia đình: cả nhà hãy đặt sẵn một câu hỏi bí mật, chẳng hạn tên thú cưng, để xác minh khi có người gọi video hoặc nhắn tin mượn tiền gấp.';

// DOM Elements
const tabBtns = document.querySelectorAll('.tab-btn');
const tabPanes = document.querySelectorAll('.tab-pane');
const textInput = document.getElementById('messageInput');
const charCount = document.getElementById('charCount');
const clearTextBtn = document.getElementById('clearTextBtn');
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const previewContainer = document.getElementById('previewContainer');
const previewImg = document.getElementById('previewImg');
const removeImgBtn = document.getElementById('removeImgBtn');
const ocrProgressBox = document.getElementById('ocrProgressBox');
const ocrProgressBar = document.getElementById('ocrProgressBar');
const ocrProgressText = document.getElementById('ocrProgressText');
const ocrResultBox = document.getElementById('ocrResultBox');
const ocrResultText = document.getElementById('ocrResultText');
const ocrErrorMessage = document.getElementById('ocrErrorMessage');
const qrResultBox = document.getElementById('qrResultBox');
const qrResultContent = document.getElementById('qrResultContent');
const analyzeBtn = document.getElementById('analyzeBtn');

// Loading & Result Elements
const loadingBox = document.getElementById('loadingBox');
const resultCard = document.getElementById('resultCard');
const alertLevelText = document.getElementById('alertLevelText');
const explanationText = document.getElementById('explanationText');
const detectedList = document.getElementById('detectedList');
const actionsList = document.getElementById('actionsList');
const safetyReminderText = document.getElementById('safetyReminderText');
const ttsBtn = document.getElementById('ttsBtn');
const speechPlaybackStatus = document.getElementById('speechPlaybackStatus');
const slowRulesSpeechStatus = document.getElementById('slowRulesSpeechStatus');
const shareResultBtn = document.getElementById('shareResultBtn');
const shareResultStatus = document.getElementById('shareResultStatus');
const emergencyCallLink = document.getElementById('emergencyCallLink');
const emergencyFamilyBtn = document.getElementById('emergencyFamilyBtn');
const linkThreatContainer = document.getElementById('linkThreatContainer');
const linkThreatList = document.getElementById('linkThreatList');
const followupBox = document.getElementById('followupBox');
const followupInput = document.getElementById('followupInput');
const followupMicBtn = document.getElementById('followupMicBtn');
const followupSendBtn = document.getElementById('followupSendBtn');
const followupStatus = document.getElementById('followupStatus');
const followupAnswerBox = document.getElementById('followupAnswerBox');
const followupAnswerText = document.getElementById('followupAnswerText');
const followupTtsBtn = document.getElementById('followupTtsBtn');
const followupChips = document.querySelectorAll('.followup-chip');
const analysisFallbackNotice = document.getElementById('analysisFallbackNotice');
const openFamilyPhoneBtn = document.getElementById('openFamilyPhoneBtn');
const familyPhoneDialog = document.getElementById('familyPhoneDialog');
const familyNameInput = document.getElementById('familyNameInput');
const familyPhoneInput = document.getElementById('familyPhoneInput');
const familyPhoneStatus = document.getElementById('familyPhoneStatus');
const saveFamilyPhoneBtn = document.getElementById('saveFamilyPhoneBtn');
const closeFamilyPhoneBtn = document.getElementById('closeFamilyPhoneBtn');
const familyPhoneLabel = document.getElementById('familyPhoneLabel');
const familyContactList = document.getElementById('familyContactList');
const chooseFamilyContactsBtn = document.getElementById('chooseFamilyContactsBtn');
const contactPickerHint = document.getElementById('contactPickerHint');
const emergencyRecipientsDialog = document.getElementById('emergencyRecipientsDialog');
const emergencyRecipientList = document.getElementById('emergencyRecipientList');
const emergencyRecipientsStatus = document.getElementById('emergencyRecipientsStatus');
const closeEmergencyRecipientsBtn = document.getElementById('closeEmergencyRecipientsBtn');
const slowRulesCard = document.getElementById('slowRulesCard');
const slowRulesSpeakBtn = document.getElementById('slowRulesSpeakBtn');
const resetBtn = document.getElementById('resetBtn');

// Accessibility controls
const fontDecreaseBtn = document.getElementById('fontDecreaseBtn');
const fontIncreaseBtn = document.getElementById('fontIncreaseBtn');
const fontSizeIndicator = document.getElementById('fontSizeIndicator');
const themeBtn = document.getElementById('contrastBtn');
const speechInputBtn = document.getElementById('speechInputBtn');
const speechInputStatus = document.getElementById('speechInputStatus');
const smsDemoDialog = document.getElementById('smsDemoDialog');
const smsDemoDescription = document.getElementById('smsDemoDescription');
const smsDemoAcceptBtn = document.getElementById('smsDemoAcceptBtn');
const smsDemoDismissBtn = document.getElementById('smsDemoDismissBtn');
const smsDemoMicStatus = document.getElementById('smsDemoMicStatus');
const smsDemoVoiceStatus = document.getElementById('smsDemoVoiceStatus');
const smsVoicePageStatus = document.getElementById('smsVoicePageStatus');
const smsVoicePageActions = document.getElementById('smsVoicePageActions');
const smsVoiceRepeatYesBtn = document.getElementById('smsVoiceRepeatYesBtn');
const smsVoiceRepeatNoBtn = document.getElementById('smsVoiceRepeatNoBtn');
const historyList = document.getElementById('historyList');
const historyStatus = document.getElementById('historyStatus');
const sidebarMenuBtn = document.getElementById('sidebarMenuBtn');
const sidebarCollapseBtn = document.getElementById('sidebarCollapseBtn');
const sidebarCloseBtn = document.getElementById('sidebarCloseBtn');
const sidebarBackdrop = document.getElementById('sidebarBackdrop');
const newCheckBtn = document.getElementById('newCheckBtn');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const notificationPresentationMode = document.getElementById('notificationPresentationMode');
const notificationAccessBtn = document.getElementById('notificationAccessBtn');
const notificationSettingsStatus = document.getElementById('notificationSettingsStatus');
const MIN_FONT_SIZE = 15;
const MAX_FONT_SIZE = 31;
let currentFontSize = 19;
let historyItems = [];
let currentHistoryId = null;
let analysisInProgress = false;
let analysisCooldownUntil = 0;
let analysisCooldownTimer = null;
let ocrIsRunning = false;
let ocrWorker = null;
let ocrWorkerPromise = null;
let ocrRecognitionQueue = Promise.resolve();
let ocrProgressHandler = null;

// ==========================================================================
// 3. LOGIC LUẬT CỨNG PHÍA CLIENT (Hỗ trợ chạy độc lập không cần backend)
// ==========================================================================
function clientMaskData(text) {
  if (!text) return '';
  let masked = text;
  masked = masked.replace(/(otp|mã\s*(?:xác\s*thực|otp|bảo\s*mật|pin|gd)?[:\s-]*)([0-9]{4,8})/gi, '$1******');
  masked = masked.replace(/(stk|số\s*tài\s*khoản|tk[:\s]*)([0-9]{3,4})([0-9]{3,10})([0-9]{2})/gi, '$1$2****$4');
  masked = masked.replace(/(0[35789]\d)(\d{4})(\d{3})/g, '$1****$3');
  masked = masked.replace(/(mật\s*khẩu|password|pass[:\s]+)([^\s,.\n]+)/gi, '$1******');
  return masked;
}

function clientAnalyzeOffline(text) {
  const lower = text.toLowerCase();
  const normalized = lower.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const hasOtpRequest =
    /(?:cung cap|gui|nhap|doc|chia se|xac nhan).{0,35}(?:otp|ma xac thuc)|(?:otp|ma xac thuc).{0,35}(?:cung cap|gui|nhap|doc|chia se|xac nhan)/.test(normalized) &&
    !/(?:khong|dung bao gio).{0,35}(?:cung cap|gui|nhap|doc|chia se).{0,20}(?:otp|ma xac thuc)/.test(normalized);
  const moneyRequest =
    /(?:vui long|hay|yeu cau|de nghi|nho|giup|can|dang can).{0,25}(?:chuyen(?: khoan| tien)?|nop(?: tien| phi)?|dong phi|dat coc|nap(?: tien| von)?|gui tien|ban tien)/.test(normalized) ||
    /(?:chuyen(?: khoan| tien)?|nop(?: tien| phi)?|nap(?: tien| von)?|gui tien|ban tien).{0,60}(?:giup|gap|ngay|vao tai khoan|cho tai khoan)/.test(normalized) ||
    /(?:cho (?:minh|em|con|chau) muon|muon tien|vay gap|can tien.{0,20}gap|ket tien.{0,20}gap|dat coc|nop.{0,20}(?:le phi|phi|thue)|nap.{0,35}(?:nhiem vu|vip|don hang))/.test(normalized);
  const moneyWarning = /(?:khong|dung bao gio).{0,35}(?:chuyen|nop|dong|nap|gui|ban).{0,20}(?:tien|phi|coc|khoan|von)/.test(normalized);
  const hasMoney = moneyRequest && !moneyWarning;
  const hasLink = /(bit\.ly|tinyurl|gg\.gg|\.xyz|\.top|\.vip|\.club|cutt\.ly|shorturl)/i.test(lower) ||
    /https?:\/\/[^\s]+(?:\.xyz|\.top|\.vip|\.club|\.online|\.site|\.tk|\.ga|\.ml|\.cf|\.gq|\.app|\.cc|\.live)/i.test(lower);
  const hasUrgency = /(trong\s*24h|se\s*bi\s*khoa|tam\s*khoa|lenh\s*bat|truy\s*na|khoi\s*to)/i.test(normalized) ||
    (/(khan\s*cap|ngay\s*lap\s*tuc)/i.test(normalized) && (hasOtpRequest || hasMoney || hasLink));
  const hasBankMention = /\b(?:ngan hang|vietcombank|vcb|techcombank|bidv|mbbank|agribank)\b/i.test(normalized);
  const hasAuthorityMention = /\b(?:cong an|vien kiem sat|toa an|csgt)\b/i.test(normalized);
  const hasPrizeClaim = /\b(?:trung thuong|trung giai|giai thuong|nhan thuong|xe sh|iphone)\b/i.test(normalized);
  const hasRelativeIdentity = /\b(?:me oi|bo oi|ba oi|con day|chau day)\b/i.test(normalized);
  const hasJobContext = /\b(?:viec lam|tuyen dung|ctv|cong tac vien|danh gia san pham|dau tu|gop von|forex)\b/i.test(normalized);

  let scenario = 'Chưa xác định được kịch bản';
  let alert_level = 'CHƯA THẤY DẤU HIỆU RÕ';
  const signs = [];
  let explanation = '';
  const actions = [];

  // Phân loại kịch bản
  if (hasBankMention && (hasOtpRequest || hasLink || (hasUrgency && /tai khoan.{0,35}(?:bi khoa|tam khoa)/i.test(normalized)))) {
    scenario = 'Giả danh ngân hàng';
  } else if (hasAuthorityMention && hasUrgency && (hasMoney || hasLink)) {
    scenario = 'Giả danh công an / cơ quan chức năng';
  } else if (hasPrizeClaim) {
    scenario = 'Trúng thưởng / nhận quà';
  } else if (hasRelativeIdentity && hasMoney) {
    scenario = 'Người quen mượn tiền';
  } else if (hasJobContext && (hasMoney || /hoa hong|loi nhuan cao|\d+\s*%/i.test(normalized))) {
    scenario = 'Việc làm hoặc đầu tư online';
  }

  // Thu thập dấu hiệu
  if (hasOtpRequest) signs.push('Yêu cầu cung cấp mã xác thực bảo mật OTP (Dấu hiệu nguy hiểm nhất).');
  if (hasLink) signs.push('Chứa đường dẫn trang web lạ hoặc liên kết rút gọn.');
  if (hasMoney) signs.push('Yêu cầu chuyển tiền, nộp lệ phí hoặc chuyển vào tài khoản cá nhân.');
  if (hasUrgency) signs.push('Tạo áp lực thời gian gấp rút hoặc đe dọa xử lý để làm nạn nhân hoảng sợ.');
  if (hasPrizeClaim) signs.push('Thông báo trúng thưởng cần được xác minh qua kênh chính thức.');

  // Xác định mức cảnh báo & luật cứng
  if (hasOtpRequest || (scenario !== 'Chưa xác định được kịch bản' && (hasMoney || hasLink || hasUrgency))) {
    alert_level = 'NGUY HIỂM CAO';
  } else if (hasMoney || hasLink || signs.length >= 1) {
    alert_level = 'CÓ DẤU HIỆU ĐÁNG NGỜ';
  } else {
    alert_level = 'CHƯA THẤY DẤU HIỆU RÕ';
  }

  // Lời giải thích và hành động
  if (alert_level === 'NGUY HIỂM CAO') {
    if (scenario === 'Giả danh ngân hàng') {
      explanation = 'Tin nhắn này giả danh ngân hàng để tạo áp lực rằng tài khoản của bạn bị khóa và yêu cầu truy cập liên kết lạ hoặc gửi mã OTP. Ngân hàng thật không bao giờ gửi tin nhắn đòi mã OTP hoặc yêu cầu nhấp vào link không phải tên miền chính thức. Đây là dấu hiệu lừa đảo nhằm đánh cắp toàn bộ số dư ngân hàng.';
      actions.push('Tuyệt đối không nhấn vào đường liên kết trong tin nhắn.');
      actions.push('Không chia sẻ mã xác thực OTP hay mật khẩu cho bất kỳ ai.');
      actions.push('Gọi ngay tổng đài in trên mặt sau thẻ ATM hoặc nhờ con cháu kiểm tra.');
    } else if (scenario === 'Giả danh công an / cơ quan chức năng') {
      explanation = 'Kẻ xấu đang mạo danh cơ quan công an hoặc viện kiểm sát để đe dọa bạn dính líu đến tội phạm và ép chuyển tiền chứng minh. Cơ quan Nhà nước không bao giờ làm việc, gửi lệnh bắt hay yêu cầu chuyển tiền qua tin nhắn hay mạng xã hội. Bạn hãy an tâm vì đây là thủ đoạn dọa nạt thường thấy của tội phạm mạng.';
      actions.push('Bình tĩnh, không làm theo bất kỳ yêu cầu chuyển tiền nào.');
      actions.push('Không cung cấp số CCCD, tài khoản ngân hàng cho số máy lạ.');
      actions.push('Báo ngay cho con cháu hoặc trực tiếp đến trụ sở Công an phường/xã gần nhất.');
    } else if (scenario === 'Trúng thưởng / nhận quà') {
      explanation = 'Tin nhắn báo tin vui trúng giải thưởng lớn nhưng lại ép bạn phải nộp trước một khoản phí làm hồ sơ hoặc tiền cọc chuyển phát. Đây là bẫy lừa đảo, ngay sau khi chuyển phí thì kẻ gian sẽ khóa liên lạc và bạn không nhận được bất kỳ giải thưởng nào. Không có chương trình chính thống nào yêu cầu đóng phí qua tài khoản cá nhân để nhận quà.';
      actions.push('Tuyệt đối không chuyển tiền cọc hoặc nộp lệ phí cho người lạ.');
      actions.push('Không cung cấp số căn cước và số tài khoản ngân hàng.');
      actions.push('Xóa tin nhắn và chia sẻ cảnh báo cho người thân trong nhà.');
    } else if (scenario === 'Người quen mượn tiền') {
      explanation = 'Tin nhắn tự xưng là con cháu hoặc người quen báo mất điện thoại và nhờ chuyển khoản gấp vào số tài khoản lạ. Kẻ gian thường lợi dụng tình thương và sự lo lắng của người lớn tuổi đối với con cháu để lừa tiền khẩn cấp. Mọi yêu cầu tài chính bất thường từ người thân đều cần kiểm chứng trước khi chuyển.';
      actions.push('Chưa vội chuyển tiền ngay dù người gửi có hối thúc đến đâu.');
      actions.push('Gọi điện thoại trực tiếp vào số cũ của người thân để nghe giọng nói xác nhận.');
      actions.push('Hỏi lại các thông tin riêng tư chỉ có gia đình biết.');
    } else if (scenario === 'Việc làm hoặc đầu tư online') {
      explanation = 'Tin nhắn quảng cáo làm việc nhẹ lương cao, giật đơn hàng Shopee hoặc đầu tư tài chính sinh lời mỗi ngày và yêu cầu nạp tiền làm nhiệm vụ. Kẻ gian có thể cho bạn rút một chút tiền lúc đầu, sau đó dụ dỗ nạp số tiền lớn rồi chặn liên lạc. Bạn tuyệt đối không tin vào các lời mời chào kiếm tiền dễ dàng qua mạng.';
      actions.push('Không nạp tiền hoặc chuyển tiền làm bất kỳ nhiệm vụ nào.');
      actions.push('Rời khỏi các hội nhóm lạ trên mạng xã hội Telegram hoặc Zalo.');
      actions.push('Nhờ người thân có hiểu biết kiểm tra lại thông tin tuyển dụng.');
    } else {
      explanation = 'Tin nhắn có các biểu hiện nguy cơ cao như đòi hỏi thông tin bí mật hoặc hối thúc chuyển tiền. Bạn cần hết sức đề phòng và không làm theo yêu cầu trong tin nhắn.';
      actions.push('Không nhấp vào bất kỳ đường link nào.');
      actions.push('Không cung cấp mã OTP hay thông tin tài khoản.');
      actions.push('Tham khảo ý kiến của con cháu hoặc người thân.');
    }
  } else if (alert_level === 'CÓ DẤU HIỆU ĐÁNG NGỜ') {
    explanation = 'Tin nhắn có chứa một số dấu hiệu bất thường như liên kết rút gọn, đề cập đến tiền bạc hoặc thúc ép thời gian. Dù chưa thể khẳng định chắc chắn 100% là lừa đảo, bạn vẫn cần cẩn trọng xác minh trước khi có bất kỳ hành động nào.';
    actions.push('Không nhấn vào đường dẫn lạ.');
    actions.push('Liên hệ lại với bên gửi qua kênh độc lập đáng tin cậy.');
    actions.push('Hỏi ý kiến của con cháu trong nhà trước khi làm theo.');
  } else {
    explanation = 'Chưa phát hiện dấu hiệu lừa đảo phổ biến trong nội dung được cung cấp. Tuy nhiên, điều này không đồng nghĩa tin nhắn chắc chắn an toàn 100%. Bạn vẫn nên giữ cảnh giác nếu các tin nhắn tiếp theo có yêu cầu liên quan đến tài chính.';
    actions.push('Giữ thái độ cẩn trọng khi nhận các tin nhắn bất ngờ.');
    actions.push('Nếu có nội dung lạ tiếp theo, hãy hỏi ngay người thân.');
    actions.push('Tra cứu kênh liên lạc chính thức nếu cần kiểm tra thêm.');
  }

  return {
    alert_level,
    scenario,
    detected_signs: signs.length > 0 ? signs : ['Chưa ghi nhận dấu hiệu lừa đảo điển hình trong đoạn tin nhắn này.'],
    explanation,
    recommended_actions: actions,
    safety_reminder: 'Đừng vội làm theo yêu cầu trong tin nhắn. Nếu chưa chắc chắn, hãy hỏi người thân hoặc liên hệ trực tiếp với cơ quan, tổ chức qua kênh chính thức.',
    analyzed_by: 'rule_engine',
    sanitized_input_preview: clientMaskData(text)
  };
}

// ==========================================================================
// 4. KIỂM TRA TRẠNG THÁI SERVER VÀ CẤU HÌNH AI
// ==========================================================================
async function checkSystemStatus() {
  try {
    const res = await fetch('/api/status');
    if (res.ok) {
      await res.json();
      isServerOnline = true;
    } else {
      setOfflineStatus();
    }
  } catch (err) {
    setOfflineStatus();
  }
}

function setOfflineStatus() {
  isServerOnline = false;
}

// ==========================================================================
// 5. CHỨC NĂNG OCR TRÍCH XUẤT CHỮ TỪ ẢNH (Tesseract.js)
// ==========================================================================
async function decodeImageFile(file) {
  if (typeof createImageBitmap === 'function') return createImageBitmap(file);

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Không thể mở ảnh đã chọn.'));
      element.src = objectUrl;
    });
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
      draw: (context, width, height) => context.drawImage(image, 0, 0, width, height),
      close: () => URL.revokeObjectURL(objectUrl)
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

async function prepareImageForOcr(file) {
  const bitmap = await decodeImageFile(file);
  const scale = Math.min(
    1,
    1200 / bitmap.width,
    Math.sqrt(8000000 / (bitmap.width * bitmap.height))
  );
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Không thể chuẩn bị ảnh để nhận diện chữ.');

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    if (typeof bitmap.draw === 'function') bitmap.draw(context, width, height);
    else context.drawImage(bitmap, 0, 0, width, height);

    return await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Không thể xử lý ảnh. Vui lòng thử ảnh khác.'));
      }, 'image/jpeg', 0.8);
    });
  } finally {
    if (typeof bitmap.close === 'function') bitmap.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}

function getOcrWorker() {
  if (ocrWorker) return Promise.resolve(ocrWorker);
  if (ocrWorkerPromise) return ocrWorkerPromise;
  if (typeof Tesseract === 'undefined') {
    return Promise.reject(new Error('Thư viện OCR chưa tải xong, vui lòng đợi vài giây hoặc kiểm tra kết nối mạng.'));
  }

  ocrWorkerPromise = Tesseract.createWorker('vie+eng', 1, {
    logger: (message) => {
      if (message.status === 'recognizing text' && ocrProgressHandler) {
        const progress = Math.round((message.progress || 0) * 100);
        ocrProgressBar.style.width = `${progress}%`;
        ocrProgressText.textContent = `Đang đọc chữ trong ảnh chụp: ${progress}%...`;
      }
    }
  }).then(async (worker) => {
    await worker.setParameters({ preserve_interword_spaces: '1' });
    ocrWorker = worker;
    return worker;
  }).catch((error) => {
    ocrWorkerPromise = null;
    throw error;
  });

  return ocrWorkerPromise;
}

function recognizeImage(image) {
  const recognition = ocrRecognitionQueue.then(async () => {
    const worker = await getOcrWorker();
    return worker.recognize(image);
  });
  ocrRecognitionQueue = recognition.catch(() => {});
  return recognition;
}

function warmOcrWorker() {
  const schedule = window.requestIdleCallback || ((callback) => window.setTimeout(callback, 0));
  schedule(() => {
    getOcrWorker().catch((error) => {
      console.warn('Không thể khởi động trước worker OCR:', error);
    });
  }, { timeout: 2000 });
}

window.addEventListener('load', warmOcrWorker, { once: true });

async function scanQrFromImage(file) {
  if (typeof window.jsQR !== 'function') return '';
  const bitmap = await decodeImageFile(file);
  const scale = Math.min(1, 1200 / bitmap.width, 1200 / bitmap.height);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  try {
    const context = canvas.getContext('2d');
    if (!context) return '';
    if (typeof bitmap.draw === 'function') bitmap.draw(context, width, height);
    else context.drawImage(bitmap, 0, 0, width, height);

    const imageData = context.getImageData(0, 0, width, height);
    const qrResult = window.jsQR(imageData.data, width, height, { inversionAttempts: 'attemptBoth' });
    return qrResult && typeof qrResult.data === 'string' ? qrResult.data.trim() : '';
  } catch (err) {
    return '';
  } finally {
    if (typeof bitmap.close === 'function') bitmap.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function runOcrOnImage(file) {
  ocrProgressBox.style.display = 'block';
  ocrResultBox.style.display = 'none';
  ocrErrorMessage.style.display = 'none';
  ocrErrorMessage.textContent = '';
  ocrErrorMessage.classList.remove('is-info');
  if (qrResultBox) qrResultBox.hidden = true;
  if (qrResultContent) qrResultContent.textContent = '';
  ocrProgressBar.style.width = '10%';
  ocrProgressText.textContent = 'Đang chuẩn bị ảnh, kiểm tra mã QR và đọc chữ tiếng Việt...';
  ocrIsRunning = true;
  refreshAnalyzeButton();

  try {
    const qrText = await scanQrFromImage(file).catch(() => '');
    if (qrText && qrResultBox && qrResultContent) {
      qrResultContent.textContent = 'Đã đọc được mã QR trong ảnh. Hãy bấm “Kiểm tra tin nhắn” bên dưới để kiểm tra nội dung.';
      qrResultBox.hidden = false;
    }

    let extracted = '';
    let confidence = 0;
    try {
      const imageForOcr = await prepareImageForOcr(file);
      ocrProgressHandler = true;
      const ret = await recognizeImage(imageForOcr);
      extracted = ret.data.text.trim();
      confidence = ret.data.confidence;
    } catch (error) {
      if (!qrText) throw error;
      console.warn('Không đọc được chữ trong ảnh nhưng vẫn tiếp tục kiểm tra mã QR:', error);
    } finally {
      ocrProgressHandler = null;
    }

    ocrProgressBox.style.display = 'none';

    const hasValidOcr = isUsableOcrText(extracted, confidence);
    if (!hasValidOcr && !qrText) {
      currentExtractedText = '';
      currentFile = null;
      fileInput.value = '';
      textInput.value = '';
      ocrResultText.value = '';
      updateCharCount();
      ocrErrorMessage.classList.add('is-info');
      ocrErrorMessage.textContent = '⚠️ Ảnh này chưa phù hợp để kiểm tra. Bạn vui lòng tải ảnh chụp hợp lệ có nội dung tin nhắn từ SMS, Zalo hoặc Facebook, hoặc ảnh chứa mã QR.';
      ocrErrorMessage.style.display = 'block';
      speakStaticText('Ảnh này chưa có nội dung tin nhắn hoặc mã QR phù hợp. Bạn vui lòng chọn ảnh chụp hợp lệ nhé!');
      return;
    }

    const combinedText = qrText
      ? (hasValidOcr ? `[Nội dung mã QR]: ${qrText}\n\n${extracted}` : `[Nội dung mã QR]: ${qrText}`)
      : extracted;

    ocrErrorMessage.classList.remove('is-info');
    ocrErrorMessage.style.display = 'none';
    currentExtractedText = combinedText;
    ocrResultBox.style.display = 'block';
    ocrResultText.value = combinedText;
    textInput.value = combinedText;
    updateCharCount();
    ocrResultText.focus();

  } catch (err) {
    console.error('OCR Error:', err);
    ocrProgressBox.style.display = 'none';
    alert('Không thể đọc chữ tự động: ' + err.message + '\n\nBạn có thể dán nội dung tin nhắn trực tiếp vào ô bên cạnh để kiểm tra ngay.');
  } finally {
    ocrProgressHandler = null;
    ocrIsRunning = false;
    refreshAnalyzeButton();
  }
}

// ==========================================================================
// XỬ LÝ SỰ KIỆN GIAO DIỆN (TABS, UPLOAD)
// ==========================================================================

// Tabs chuyển đổi
tabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    tabBtns.forEach((b) => {
      b.classList.remove('active');
      b.setAttribute('aria-selected', 'false');
    });
    tabPanes.forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');
    const targetPane = document.getElementById(btn.dataset.tab);
    if (targetPane) targetPane.classList.add('active');
  });
});

const startCheckFromGuideBtn = document.getElementById('startCheckFromGuideBtn');
if (startCheckFromGuideBtn) {
  startCheckFromGuideBtn.addEventListener('click', () => {
    const textTabBtn = document.querySelector('[data-tab="tab-text"]');
    if (textTabBtn) textTabBtn.click();
  });
}

// Đếm ký tự
textInput.addEventListener('input', updateCharCount);
ocrResultText.addEventListener('input', () => {
  currentExtractedText = ocrResultText.value;
  textInput.value = currentExtractedText;
  updateCharCount();
});
function updateCharCount() {
  const len = textInput.value.length;
  charCount.textContent = `${len} ký tự`;
  if (ocrResultBox.style.display !== 'none' && ocrResultText.value !== textInput.value) {
    ocrResultText.value = textInput.value;
    currentExtractedText = textInput.value;
  }
}

// Xóa văn bản
clearTextBtn.addEventListener('click', () => {
  textInput.value = '';
  updateCharCount();
  textInput.focus();
});

// Kéo thả và chọn tệp ảnh
dropzone.addEventListener('click', () => fileInput.click());

dropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropzone.classList.add('dragover');
});

dropzone.addEventListener('dragleave', () => {
  dropzone.classList.remove('dragover');
});

dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.classList.remove('dragover');
  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
    handleSelectedImage(e.dataTransfer.files[0]);
  }
});

fileInput.addEventListener('change', (e) => {
  if (e.target.files && e.target.files[0]) {
    handleSelectedImage(e.target.files[0]);
  }
});

function handleSelectedImage(file) {
  // Kiểm tra định dạng
  const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
  if (!validTypes.includes(file.type)) {
    alert('Định dạng tệp không hợp lệ! Vui lòng chọn ảnh chụp màn hình dạng PNG, JPG, JPEG hoặc WEBP.');
    return;
  }

  // Giới hạn kích thước (tối đa 10MB)
  if (file.size > 10 * 1024 * 1024) {
    alert('Ảnh chụp quá lớn (vượt quá 10MB). Vui lòng chọn ảnh có dung lượng nhỏ hơn.');
    return;
  }

  currentFile = file;
  textInput.value = '';
  ocrResultText.value = '';
  currentExtractedText = '';
  ocrResultBox.style.display = 'none';
  ocrErrorMessage.style.display = 'none';
  ocrErrorMessage.textContent = '';
  ocrErrorMessage.classList.remove('is-info');
  resultCard.style.display = 'none';
  syncSlowRulesVisibility();
  emergencyCallLink.hidden = true;
  if (emergencyFamilyBtn) emergencyFamilyBtn.hidden = true;
  if (linkThreatContainer) linkThreatContainer.hidden = true;
  if (emergencyFamilyBtn) emergencyFamilyBtn.hidden = true;
  if (linkThreatContainer) linkThreatContainer.hidden = true;
  resetBtn.style.display = 'none';
  updateCharCount();
  if (currentPreviewUrl) URL.revokeObjectURL(currentPreviewUrl);
  currentPreviewUrl = URL.createObjectURL(file);
  previewImg.src = currentPreviewUrl;
  previewContainer.style.display = 'block';
  runOcrOnImage(file);
}

// Xóa ảnh đã chọn
removeImgBtn.addEventListener('click', () => {
  const removedOcrText = currentExtractedText;
  currentFile = null;
  if (currentPreviewUrl) {
    URL.revokeObjectURL(currentPreviewUrl);
    currentPreviewUrl = null;
  }
  fileInput.value = '';
  previewImg.src = '';
  previewContainer.style.display = 'none';
  ocrResultBox.style.display = 'none';
  ocrProgressBox.style.display = 'none';
  if (qrResultBox) qrResultBox.hidden = true;
  if (qrResultContent) qrResultContent.textContent = '';
  ocrErrorMessage.style.display = 'none';
  ocrErrorMessage.textContent = '';
  ocrErrorMessage.classList.remove('is-info');
  if (removedOcrText && textInput.value === removedOcrText) {
    textInput.value = '';
    updateCharCount();
  }
  currentExtractedText = '';
});

// ==========================================================================
// QUY TRÌNH PHÂN TÍCH CHÍNH
// ==========================================================================
analyzeBtn.addEventListener('click', () => handleAnalyze());

function refreshAnalyzeButton() {
  const isCoolingDown = Date.now() < analysisCooldownUntil;
  const isLocked = analysisInProgress || ocrIsRunning || isCoolingDown;
  analyzeBtn.disabled = isLocked;
  analyzeBtn.setAttribute('aria-busy', String(analysisInProgress || ocrIsRunning));
  analyzeBtn.textContent = isLocked ? 'Đang kiểm tra...' : 'Kiểm tra tin nhắn';
}

function beginAnalysisAttempt() {
  if (analysisInProgress || ocrIsRunning || Date.now() < analysisCooldownUntil) return false;
  analysisInProgress = true;
  analysisCooldownUntil = Date.now() + 2500;
  if (analysisCooldownTimer) window.clearTimeout(analysisCooldownTimer);
  refreshAnalyzeButton();
  return true;
}

function finishAnalysisAttempt() {
  analysisInProgress = false;
  if (analysisCooldownTimer) window.clearTimeout(analysisCooldownTimer);
  const remaining = analysisCooldownUntil - Date.now();
  if (remaining > 0) {
    analysisCooldownTimer = window.setTimeout(() => {
      analysisCooldownTimer = null;
      refreshAnalyzeButton();
    }, remaining);
  } else {
    analysisCooldownTimer = null;
  }
  refreshAnalyzeButton();
}

async function handleAnalyze(options = {}) {
  if (!beginAnalysisAttempt()) return;
  if (!options.voiceDemo) cancelSmsVoiceFlow();
  cancelSpeechInput();
  const content = textInput.value.trim();

  // Kiểm tra đầu vào rỗng
  if (!content) {
    const hasUploadedImage = previewContainer.style.display !== 'none';
    alert(hasUploadedImage
      ? 'Ảnh bạn vừa tải chưa phải ảnh chụp hợp lệ có nội dung tin nhắn. Vui lòng chọn ảnh chụp tin nhắn SMS, Zalo hoặc Facebook, hoặc dán nội dung tin nhắn vào ô nhập.'
      : 'Bạn vui lòng dán nội dung tin nhắn hoặc tải ảnh chụp hợp lệ có nội dung tin nhắn để kiểm tra.');
    textInput.focus();
    finishAnalysisAttempt();
    return;
  }

  // Kiểm tra độ dài tối thiểu
  if (content.length < 4) {
    alert('Nội dung quá ngắn để nhận diện chính xác. Bạn vui lòng nhập đầy đủ câu chữ trong tin nhắn nhé.');
    finishAnalysisAttempt();
    return;
  }

  // 1. Hiển thị trạng thái đang xử lý
  loadingBox.style.display = 'block';
  resultCard.style.display = 'none';
  analysisFallbackNotice.hidden = true;
  syncSlowRulesVisibility();
  emergencyCallLink.hidden = true;
  if (emergencyFamilyBtn) emergencyFamilyBtn.hidden = true;
  if (linkThreatContainer) linkThreatContainer.hidden = true;
  refreshAnalyzeButton();
  loadingBox.scrollIntoView({ behavior: 'smooth', block: 'center' });

  // Dừng giọng nói cũ nếu đang phát
  stopSpeaking();
  if (options.autoRead !== false && isMobileSpeechEnvironment() && hasSpeechSynthesisSupport()) {
    speakText('Đang kiểm tra.', null, ttsBtn);
  }

  let analysisResult;
  let analysisTimedOut = false;

  try {
    if (isServerOnline) {
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      let timeoutId;
      const timeoutPromise = new Promise((resolve, reject) => {
        timeoutId = window.setTimeout(() => {
          analysisTimedOut = true;
          if (controller) controller.abort();
          reject(new Error('ANALYSIS_TIMEOUT'));
        }, 12000);
      });

      try {
        const requestPromise = fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: content, isSmsMessage: options.isSmsMessage === true }),
          signal: controller ? controller.signal : undefined
        }).then(async (response) => {
          if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || 'Lỗi xử lý từ máy chủ.');
          }
          return response.json();
        });
        analysisResult = await Promise.race([requestPromise, timeoutPromise]);
      } finally {
        window.clearTimeout(timeoutId);
      }
    } else {
      // Chạy Rule Engine nội bộ độc lập trên client
      await new Promise((r) => setTimeout(r, 700)); // Hiệu ứng nhẹ
      analysisResult = clientAnalyzeOffline(content);
    }

    // Hiển thị kết quả
    renderResult(analysisResult, {
      historyText: content,
      autoRead: options.autoRead !== false,
      voiceDemo: options.voiceDemo === true,
      isSmsMessage: options.isSmsMessage === true,
      smsVoiceFlowToken: options.smsVoiceFlowToken
    });
  } catch (err) {
    console.warn('Lỗi phân tích mạng, chuyển sang phân tích an toàn nội bộ:', err);
    const fallbackResult = clientAnalyzeOffline(content);
    fallbackResult.fallback_notice = analysisTimedOut
      ? 'Máy chủ phản hồi quá lâu. Kết quả dưới đây được phân tích bằng quy tắc an toàn trên thiết bị.'
      : 'Không kết nối được máy chủ. Kết quả dưới đây được phân tích bằng quy tắc an toàn trên thiết bị.';
    renderResult(fallbackResult, {
      historyText: content,
      autoRead: options.autoRead !== false,
      voiceDemo: options.voiceDemo === true,
      isSmsMessage: options.isSmsMessage === true,
      smsVoiceFlowToken: options.smsVoiceFlowToken
    });
  } finally {
    loadingBox.style.display = 'none';
    finishAnalysisAttempt();
  }
}

// ==========================================================================
// 8. KẾT XUẤT KẾT QUẢ PHÂN TÍCH (RENDER RESULT)
// ==========================================================================
function syncSlowRulesVisibility() {
  slowRulesCard.hidden = resultCard.style.display === 'block';
}

function prepareResultForMessageSource(data, isSmsMessage) {
  if (isSmsMessage) return data;

  const omitHotlineSentences = (text) => String(text || '')
    .replace(/[^.!?]+[.!?]?/g, (sentence) =>
      /(?:\b156\b|tổng đài|đường dây nóng)/i.test(sentence) ? '' : sentence)
    .replace(/\s+/g, ' ')
    .trim();
  const recommendedActions = Array.isArray(data.recommended_actions)
    ? data.recommended_actions.map((action) =>
      /(?:\b156\b|tổng đài|đường dây nóng)/i.test(String(action))
        ? 'Hãy nhờ con cháu hoặc người thân cùng kiểm tra và xử lý qua kênh chính thức.'
        : action)
    : data.recommended_actions;

  return {
    ...data,
    explanation: omitHotlineSentences(data.explanation) ||
      'Bạn hãy nhờ con cháu hoặc người thân cùng kiểm tra tin nhắn trước khi làm theo.',
    recommended_actions: recommendedActions,
    safety_reminder: omitHotlineSentences(data.safety_reminder) ||
      'Nếu còn băn khoăn, hãy hỏi con cháu hoặc người thân trước khi làm theo.'
  };
}

function renderResult(data, options = {}) {
  resetFollowupState();
  currentResultText = typeof options.historyText === 'string'
    ? options.historyText
    : textInput.value.trim();
  currentResultIsSmsMessage = options.isSmsMessage === true;
  data = prepareResultForMessageSource(data, currentResultIsSmsMessage);
  currentResultData = data;

  // Đặt class mức độ cho card kết quả
  resultCard.className = 'result-card';
  let levelClass = 'level-unclear';

  if (data.alert_level === 'NGUY HIỂM CAO') {
    levelClass = 'level-high';
  } else if (data.alert_level === 'CÓ DẤU HIỆU ĐÁNG NGỜ') {
    levelClass = 'level-suspicious';
  }

  resultCard.classList.add(levelClass);
  resultCard.style.display = 'block';
  const fallbackNotice = data.fallback_notice || data.fallback_info?.message || '';
  analysisFallbackNotice.textContent = fallbackNotice;
  analysisFallbackNotice.hidden = !fallbackNotice;
  syncSlowRulesVisibility();
  const canReportScam = data.alert_level === 'NGUY HIỂM CAO' ||
    data.alert_level === 'CÓ DẤU HIỆU ĐÁNG NGỜ';
  emergencyCallLink.hidden = !canReportScam || !currentResultIsSmsMessage;
  if (emergencyFamilyBtn) emergencyFamilyBtn.hidden = data.alert_level !== 'NGUY HIỂM CAO';

  // Hiển thị kết quả đối soát liên kết độc hại nếu có
  if (linkThreatContainer && linkThreatList) {
    const threats = data.link_threat_report?.detectedLinks?.filter((l) => l.isSuspicious) || [];
    if (threats.length > 0) {
      linkThreatList.innerHTML = threats
        .map((t) => `<li class="link-threat-item"><strong>${escapeHtml(t.url)}</strong>: ${escapeHtml(t.threatReason)}</li>`)
        .join('');
      linkThreatContainer.hidden = false;
    } else {
      linkThreatContainer.hidden = true;
    }
  }
  resetBtn.style.display = 'inline-flex';
  resultCard.querySelectorAll('.result-disclosure').forEach((disclosure) => {
    disclosure.open = false;
  });

  // 1. Mức độ cảnh báo
  alertLevelText.textContent = data.alert_level;
  shareResultStatus.textContent = '';
  speechPlaybackStatus.textContent = '';

  // 2. Vì sao tin nhắn đáng ngờ?
  explanationText.textContent = data.explanation;

  // Dấu hiệu phát hiện
  detectedList.innerHTML = '';
  if (Array.isArray(data.detected_signs)) {
    data.detected_signs.forEach((sign) => {
      const li = document.createElement('li');
      li.className = 'detected-item';
      li.textContent = sign;
      detectedList.appendChild(li);
    });
  }

  // 4. Những việc nên làm
  actionsList.innerHTML = '';
  if (Array.isArray(data.recommended_actions)) {
    data.recommended_actions.forEach((act, idx) => {
      const li = document.createElement('li');
      li.className = 'action-item';
      const number = document.createElement('span');
      number.className = 'action-item-icon';
      number.textContent = String(idx + 1);
      const text = document.createElement('span');
      text.textContent = act;
      li.append(number, text);
      actionsList.appendChild(li);
    });
  }

  // 5. Lời nhắc an toàn
  safetyReminderText.textContent = data.safety_reminder || 'Đừng vội làm theo yêu cầu trong tin nhắn. Nếu chưa chắc chắn, hãy hỏi người thân hoặc liên hệ trực tiếp với cơ quan, tổ chức qua kênh chính thức.';

  if (options.historyText && options.saveHistory !== false) {
    saveHistoryEntry(options.historyText, {
      ...data,
      is_sms_message: currentResultIsSmsMessage
    });
  }

  if (data.alert_level === 'NGUY HIỂM CAO' && options.historyText) {
    try {
      if (typeof navigator.vibrate === 'function') {
        navigator.vibrate([200, 100, 200, 100, 300]);
      }
    } catch (error) {
      console.warn('Thiết bị không hỗ trợ rung cảnh báo:', error);
    }
  }

  if (options.voiceDemo) {
    speakSmsDemoResult(true, options.smsVoiceFlowToken);
  } else if (options.autoRead) {
    speakResult();
  }

  // Cuộn mượt đến bảng kết quả
  resultCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

shareResultBtn.addEventListener('click', async () => {
  const result = currentResultData;
  const messageText = (currentResultText || textInput.value || '').trim();
  if (!result || !messageText) {
    shareResultStatus.textContent = 'Chưa có nội dung và kết quả để chia sẻ. Bạn hãy kiểm tra tin nhắn trước.';
    return;
  }

  const alertLevel = result.alert_level || alertLevelText.textContent || 'Chưa xác định';
  const scenario = result.scenario && result.scenario !== 'Chưa xác định được kịch bản'
    ? result.scenario
    : 'Thủ đoạn đáng ngờ mới';
  const signs = Array.isArray(result.detected_signs) && result.detected_signs.length > 0
    ? result.detected_signs.join('; ')
    : (result.explanation || 'Chưa ghi nhận dấu hiệu cụ thể.');
  const actions = Array.isArray(result.recommended_actions)
    ? result.recommended_actions.slice(0, 2).filter(Boolean).join('; ')
    : '';
  const isImageInput = Boolean(currentFile);
  const canAttachImage = isImageInput &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    (() => {
      try {
        return navigator.canShare({ files: [currentFile] });
      } catch (error) {
        console.warn('Không thể xác nhận hỗ trợ chia sẻ ảnh:', error);
        return false;
      }
    })();
  const websiteUrl = window.location.origin || window.location.href;
  const sharedMessageContent = isImageInput
    ? (canAttachImage
      ? '📩 Nội dung: (Vui lòng xem chi tiết trong ảnh chụp màn hình đính kèm)'
      : '📩 Nội dung: Ảnh chụp màn hình cần được gửi kèm riêng vì thiết bị hoặc ứng dụng chia sẻ không hỗ trợ đính kèm ảnh.')
    : `📩 Nội dung tin nhắn:\n"${messageText}"`;
  const message = [
    '[LÁ CHẮN NGƯỜI THÂN - CẢNH BÁO AN TOÀN]',
    '',
    'Tôi vừa kiểm tra một tin nhắn đáng ngờ trên Lá Chắn Người Thân và nhận được kết quả:',
    `⚠️ Mức độ: ${alertLevel}`,
    `📋 Kịch bản: ${scenario}`,
    '',
    sharedMessageContent,
    '',
    `💡 Dấu hiệu: ${signs}`,
    `🛡️ Việc cần làm ngay: ${actions || 'Hãy xác minh qua kênh chính thức trước khi làm theo yêu cầu.'}`,
    '',
    'Bạn hãy xem giúp tôi với nhé!',
    `👉 Link công cụ kiểm tra: ${websiteUrl}`
  ].join('\n');
  shareResultBtn.disabled = true;
  shareResultStatus.textContent = 'Đang mở lựa chọn chia sẻ.';

  try {
    if (typeof navigator.share === 'function') {
      const shareData = { title: 'Lá Chắn Người Thân - Cảnh báo an toàn', text: message };
      if (canAttachImage) shareData.files = [currentFile];
      await navigator.share(shareData);
      shareResultStatus.textContent = isImageInput && !canAttachImage
        ? 'Đã chia sẻ nội dung kết quả. Thiết bị không hỗ trợ đính kèm ảnh; bạn hãy gửi ảnh riêng nếu cần.'
        : 'Đã gửi kết quả chia sẻ.';
      return;
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(message);
      shareResultStatus.textContent = isImageInput
        ? 'Đã sao chép nội dung kết quả. Hãy đính kèm ảnh riêng khi gửi bằng ứng dụng bạn chọn.'
        : 'Đã sao chép kết quả. Hãy mở ứng dụng bạn muốn dùng rồi dán nội dung để gửi.';
    } else {
        shareResultStatus.textContent = 'Trình duyệt này không hỗ trợ chia sẻ trực tiếp. Hãy thử trên điện thoại hoặc trình duyệt khác.';
    }
  } catch (error) {
    if (error.name === 'AbortError') {
      shareResultStatus.textContent = 'Bạn đã đóng lựa chọn chia sẻ.';
    } else {
      console.error('Không thể chia sẻ kết quả:', error);
      shareResultStatus.textContent = 'Không thể chia sẻ lúc này. Bạn hãy thử lại sau.';
    }
  } finally {
    shareResultBtn.disabled = false;
  }
});

// ==========================================================================
// 9. ĐỌC KẾT QUẢ BẰNG GIỌNG NÓI (TEXT-TO-SPEECH CHO NGƯỜI CAO TUỔI)
// ==========================================================================
ttsBtn.addEventListener('click', () => {
  if (smsVoiceFlowActive || smsVoiceRecognition) cancelSmsVoiceFlow({ keepSpeech: true });
  toggleSpeech(ttsBtn);
});
slowRulesSpeakBtn.addEventListener('click', () => toggleSpeech(slowRulesSpeakBtn));
followupTtsBtn.addEventListener('click', () => toggleSpeech(followupTtsBtn));
followupSendBtn.addEventListener('click', () => submitFollowupQuestion());
followupMicBtn.addEventListener('click', () => toggleFollowupSpeechInput());
followupInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    submitFollowupQuestion();
  }
});
followupChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    followupInput.value = chip.dataset.question || chip.textContent.trim();
    submitFollowupQuestion();
  });
});

function getSpeechButtonDefaultLabel(button) {
  if (button === slowRulesSpeakBtn) return '🔊 BẤM ĐỂ NGHE 3 NGUYÊN TẮC';
  if (button === followupTtsBtn) return '🔊 NGHE LẠI';
  return '🔊 BẤM ĐỂ NGHE KẾT QUẢ';
}

function toggleSpeech(button = ttsBtn) {
  if (isSpeechActive) {
    const controlButton = activeSpeechButton || button;
    if (activeNativeTtsRequestId) {
      stopSpeaking();
      setSpeechPlaybackStatus(controlButton, 'Đã dừng đọc. Bấm để nghe lại.');
      return;
    }

    if (isSpeechPaused) {
      if (currentAudio) {
        const playback = currentAudio.play();
        if (playback && typeof playback.catch === 'function') {
          playback.catch(() => {
            if (currentAudioFallback) currentAudioFallback();
          });
        }
      } else if (pausedSpeech) {
        const savedSpeech = pausedSpeech;
        pausedSpeech = null;
        const remainingText = savedSpeech.text.slice(savedSpeech.offset).trimStart();
        if (remainingText) {
          speakText(remainingText, savedSpeech.onEnd, savedSpeech.controlButton);
        } else {
          stopSpeaking();
          if (savedSpeech.onEnd) savedSpeech.onEnd();
        }
        return;
      } else {
        window.speechSynthesis.resume();
      }
      isSpeechPaused = false;
      controlButton.textContent = '⏸️ Tạm dừng đọc';
    } else {
      if (currentAudio) {
        currentAudio.pause();
      } else if (currentUtterance) {
        const utterance = currentUtterance;
        pausedSpeech = {
          text: utterance.text,
          offset: Math.min(speechBoundaryOffset, utterance.text.length),
          onEnd: currentSpeechOnEnd,
          controlButton
        };
        currentUtterance = null;
        if (speechStartTimer) {
          window.clearTimeout(speechStartTimer);
          speechStartTimer = null;
        }
        try {
          window.speechSynthesis.cancel();
        } catch (error) {
          pausedSpeech = null;
          currentUtterance = utterance;
          console.error('Không thể dừng giọng đọc trên thiết bị:', error);
          setSpeechPlaybackStatus(controlButton, 'Không thể tạm dừng giọng đọc trên thiết bị này.');
          return;
        }
      } else {
        window.speechSynthesis.pause();
      }
      isSpeechPaused = true;
      controlButton.textContent = '▶️ Đọc tiếp';
      setSpeechPlaybackStatus(controlButton, 'Đã tạm dừng. Bấm “Đọc tiếp” để tiếp tục.');
    }
    return;
  }

  if (button === slowRulesSpeakBtn) {
    speakStaticText(SLOW_RULES_SPEECH_TEXT, null, button);
  } else if (button === followupTtsBtn) {
    const answer = followupAnswerText.textContent.trim();
    if (answer) speakStaticText(answer, null, button);
  } else {
    speakResult();
  }
}

function getResultSpeechText() {
  const level = alertLevelText.textContent;
  const why = explanationText.textContent;

  const actionItems = Array.from(actionsList.querySelectorAll('.action-item > span:last-child'))
    .slice(0, 2)
    .map((item, i) => `Việc thứ ${i + 1}: ${item.textContent}`)
    .join('. ');
  const hotlineAdvice = currentResultIsSmsMessage &&
    (level === 'NGUY HIỂM CAO' || level === 'CÓ DẤU HIỆU ĐÁNG NGỜ')
    ? 'Bạn có thể gọi miễn phí Tổng đài 156 để báo tin nhắn hoặc cuộc gọi có dấu hiệu lừa đảo.'
    : '';

  return `
    Xin thông báo.
    Mức độ cảnh báo: ${level}.
    Vì sao cần cảnh giác: ${why}.
    Việc bạn nên làm ngay là: ${actionItems}.
    ${safetyReminderText.textContent}
    ${hotlineAdvice}
  `;
}

function speakResult() {
  speakText(getResultSpeechText(), null, ttsBtn);
}

function speakStaticText(text, onEnd, controlButton = ttsBtn) {
  if (hasNativeSpeechOutput()) {
    speakText(text, onEnd, controlButton);
    return;
  }

  if (isMobileSpeechEnvironment() && hasSpeechSynthesisSupport()) {
    if (speakText(text, onEnd, controlButton)) return;
  }

  if (typeof Audio !== 'function' || !navigator.onLine) {
    speakText(text, onEnd, controlButton);
    return;
  }

  stopSpeaking();
  activeSpeechButton = controlButton;
  audioQueue = MessageTts.splitText(text);
  audioQueueIndex = 0;
  const playbackToken = ++audioPlaybackToken;
  isSpeechActive = true;
  isSpeechPaused = false;
  setSpeechPlaybackStatus(controlButton, '');
  controlButton.textContent = '⏸️ Tạm dừng đọc';

  const finish = () => {
    if (playbackToken !== audioPlaybackToken) return;
    currentAudio = null;
    currentAudioFallback = null;
    audioQueue = [];
    resetSpeechState(controlButton);
    activeSpeechButton = null;
    setSpeechPlaybackStatus(controlButton, '');
    if (onEnd) onEnd();
  };

  const fallbackToDevice = () => {
    if (playbackToken !== audioPlaybackToken) return;
    const remainingText = audioQueue.slice(audioQueueIndex).join(' ');
    speakText(remainingText || text, onEnd, controlButton);
  };
  currentAudioFallback = fallbackToDevice;

  const playNext = () => {
    if (playbackToken !== audioPlaybackToken) return;
    if (audioQueueIndex >= audioQueue.length) {
      finish();
      return;
    }

    const sentence = audioQueue[audioQueueIndex];
    const audioUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&q=${encodeURIComponent(sentence)}`;
    let audio;
    try {
      audio = new Audio(audioUrl);
    } catch (error) {
      fallbackToDevice();
      return;
    }
    currentAudio = audio;
    audio.volume = 1;
    audio.onended = () => {
      if (playbackToken !== audioPlaybackToken) return;
      currentAudio = null;
      audioQueueIndex += 1;
      playNext();
    };
    audio.onerror = fallbackToDevice;

    try {
      const playback = audio.play();
      if (playback && typeof playback.catch === 'function') {
        playback.catch(fallbackToDevice);
      }
    } catch (error) {
      fallbackToDevice();
    }
  };

  controlButton.classList.add('speaking');
  playNext();
}

function chooseVietnameseVoice(voices) {
  const normalizeName = (name) => name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/g, 'd')
    .toLowerCase();
  const voicePriorityPatterns = [
    /google.*tieng viet|vi[-_]vn[-_]standard[-_]a/i,
    /hoai\s*-?\s*my|microsoft.*hoai\s*-?\s*my.*natural/i,
    /\blinh\b|vietnamese\s*\(female\)/i
  ];

  for (const pattern of voicePriorityPatterns) {
    const match = voices.find((voice) => pattern.test(normalizeName(voice.name)));
    if (match) return match;
  }

  return voices.find((voice) => /^vi[-_]vn$/i.test(voice.lang)) || null;
}

function refreshVietnameseVoices() {
  if (!('speechSynthesis' in window)) return;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return;

  preferredVietnameseVoice = chooseVietnameseVoice(voices);
}

if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = refreshVietnameseVoices;
  refreshVietnameseVoices();
}

function hasSpeechSynthesisSupport() {
  return 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function';
}

function isMobileSpeechEnvironment() {
  const hasCoarsePointer = typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  return MessageTts.isMobileDevice(navigator, hasCoarsePointer);
}

function setSpeechPlaybackStatus(controlButton, message) {
  const status = controlButton === slowRulesSpeakBtn
    ? slowRulesSpeechStatus
    : speechPlaybackStatus;
  status.textContent = message;
}

function speakText(text, onEnd, controlButton = ttsBtn) {
  if (hasNativeSpeechOutput()) {
    stopSpeaking();
    const requestId = `tts-${++nativeTtsRequestSequence}`;
    activeNativeTtsRequestId = requestId;
    activeSpeechButton = controlButton;
    currentSpeechOnEnd = onEnd;
    isSpeechActive = true;
    isSpeechPaused = false;
    setSpeechPlaybackStatus(controlButton, '');
    controlButton.textContent = '⏹️ DỪNG ĐỌC';

    try {
      window.LaChanSpeech.speakText(requestId, text);
    } catch (error) {
      finishNativeTextToSpeech(requestId, 'tts-playback-failed');
    }
    return true;
  }

  if (!hasSpeechSynthesisSupport()) {
    controlButton.textContent = getSpeechButtonDefaultLabel(controlButton);
    setSpeechPlaybackStatus(controlButton, 'Trình duyệt này chưa hỗ trợ đọc giọng nói trên thiết bị.');
    return false;
  }

  stopSpeaking();
  activeSpeechButton = controlButton;
  currentSpeechOnEnd = onEnd;
  speechBoundaryOffset = 0;
  currentUtterance = new SpeechSynthesisUtterance(text);
  const utterance = currentUtterance;
  utterance.lang = 'vi-VN';
  utterance.rate = 0.9;
  utterance.pitch = 1.08;
  utterance.volume = 1;
  isSpeechPaused = false;
  isSpeechActive = true;
  setSpeechPlaybackStatus(controlButton, '');
  controlButton.textContent = '⏸️ Tạm dừng đọc';

  let voices = [];
  try {
    voices = window.speechSynthesis.getVoices();
  } catch (error) {
    console.warn('Không thể tải danh sách giọng đọc:', error);
  }
  utterance.voice = chooseVietnameseVoice(voices) || preferredVietnameseVoice || null;

  const finish = (error = null, callOnEnd = true) => {
    if (currentUtterance !== utterance) return;
    if (speechStartTimer) {
      window.clearTimeout(speechStartTimer);
      speechStartTimer = null;
    }
    currentUtterance = null;
    pausedSpeech = null;
    currentSpeechOnEnd = null;
    resetSpeechState(controlButton);
    activeSpeechButton = null;
    const wasInterrupted = error === 'canceled' || error === 'interrupted';
    setSpeechPlaybackStatus(controlButton, error && !wasInterrupted
      ? 'Không phát được âm thanh. Hãy kiểm tra âm lượng, chế độ im lặng và thử lại.'
      : '');
    if (!error && callOnEnd && onEnd) onEnd();
  };

  utterance.onend = () => finish();
  utterance.onerror = (event) => finish(event && event.error ? event.error : 'unknown');
  utterance.onboundary = (event) => {
    if (currentUtterance !== utterance || !Number.isFinite(event.charIndex)) return;
    const boundaryLength = Number.isFinite(event.charLength) ? event.charLength : 0;
    speechBoundaryOffset = Math.min(utterance.text.length, event.charIndex + boundaryLength);
  };
  let hasStarted = false;
  utterance.onstart = () => {
    if (currentUtterance !== utterance) return;
    hasStarted = true;
    if (speechStartTimer) {
      window.clearTimeout(speechStartTimer);
      speechStartTimer = null;
    }
    isSpeechActive = true;
    controlButton.classList.add('speaking');
  };

  try {
    window.speechSynthesis.speak(utterance);
  } catch (error) {
    console.error('Không thể phát giọng nói trên thiết bị:', error);
    finish('speech-start-failed', false);
    return false;
  }

  if (!hasStarted) {
    speechStartTimer = window.setTimeout(() => {
      speechStartTimer = null;
      if (currentUtterance !== utterance || hasStarted) return;
      finish('speech-start-timeout', false);
      try {
        window.speechSynthesis.cancel();
      } catch (error) {
        console.warn('Không thể dừng giọng đọc chưa bắt đầu:', error);
      }
    }, 8000);
  }

  if (isMobileSpeechEnvironment()) {
    try {
      window.speechSynthesis.resume();
    } catch (error) {
      console.warn('Không thể tiếp tục phát giọng nói trên thiết bị:', error);
    }
  }
  return true;
}

function hasNativeSpeechOutput() {
  return Boolean(window.LaChanSpeech &&
    typeof window.LaChanSpeech.speakText === 'function' &&
    typeof window.LaChanSpeech.stopText === 'function');
}

function finishNativeTextToSpeech(requestId, error = '') {
  if (activeNativeTtsRequestId !== requestId) return;
  const controlButton = activeSpeechButton || ttsBtn;
  const onEnd = currentSpeechOnEnd;
  activeNativeTtsRequestId = null;
  currentSpeechOnEnd = null;
  resetSpeechState(controlButton);

  if (error === 'vietnamese-voice-unavailable') {
    setSpeechPlaybackStatus(controlButton, 'Điện thoại chưa có giọng đọc tiếng Việt. Hãy cài giọng tiếng Việt trong phần cài đặt chuyển văn bản thành giọng nói.');
  } else if (error) {
    setSpeechPlaybackStatus(controlButton, 'Không phát được âm thanh. Hãy tăng âm lượng phương tiện rồi thử lại.');
  } else {
    setSpeechPlaybackStatus(controlButton, '');
    if (onEnd) onEnd();
  }
  activeSpeechButton = null;
}

window.onLaChanNativeTtsEvent = function (requestId, eventName, error) {
  if (activeNativeTtsRequestId !== requestId) return;
  if (eventName === 'start') {
    if (activeSpeechButton) activeSpeechButton.classList.add('speaking');
    return;
  }
  if (eventName === 'end') {
    finishNativeTextToSpeech(requestId);
    return;
  }
  if (eventName === 'error') {
    finishNativeTextToSpeech(requestId, error || 'tts-playback-failed');
  }
};

function resetSpeechState(controlButton = activeSpeechButton || ttsBtn) {
  isSpeechActive = false;
  isSpeechPaused = false;
  controlButton.classList.remove('speaking');
  controlButton.textContent = getSpeechButtonDefaultLabel(controlButton);
}

function stopSpeaking() {
  const controlButton = activeSpeechButton;
  const nativeRequestId = activeNativeTtsRequestId;
  activeNativeTtsRequestId = null;
  if (nativeRequestId && window.LaChanSpeech &&
      typeof window.LaChanSpeech.stopText === 'function') {
    try {
      window.LaChanSpeech.stopText(nativeRequestId);
    } catch (error) {
      console.error('Không thể dừng giọng đọc trên Android:', error);
    }
  }
  const hasActiveUtterance = currentUtterance !== null;
  audioPlaybackToken += 1;
  currentAudioFallback = null;
  if (currentAudio) {
    currentAudio.onended = null;
    currentAudio.onerror = null;
    currentAudio.pause();
    currentAudio.src = '';
    currentAudio = null;
  }
  audioQueue = [];
  audioQueueIndex = 0;
  if (speechStartTimer) {
    window.clearTimeout(speechStartTimer);
    speechStartTimer = null;
  }
  currentUtterance = null;
  pausedSpeech = null;
  currentSpeechOnEnd = null;
  speechBoundaryOffset = 0;
  if (hasActiveUtterance && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  resetSpeechState(controlButton || ttsBtn);
  setSpeechPlaybackStatus(controlButton || ttsBtn, '');
  activeSpeechButton = null;
}

function resetFollowupState() {
  followupRequestSequence += 1;
  followupRequestInProgress = false;
  if (followupAbortController) {
    followupAbortController.abort();
    followupAbortController = null;
  }
  if (followupRecognition) {
    const recognition = followupRecognition;
    followupRecognition = null;
    recognition.onend = null;
    recognition.onerror = null;
    try {
      recognition.abort();
    } catch (error) {
      console.warn('Không thể dừng nhận giọng nói câu hỏi cũ:', error);
    }
  }
  if (activeSpeechButton === followupTtsBtn) {
    stopSpeaking();
  } else {
    followupTtsBtn.classList.remove('speaking');
    followupTtsBtn.textContent = getSpeechButtonDefaultLabel(followupTtsBtn);
  }
  followupInput.value = '';
  followupAnswerText.textContent = '';
  followupAnswerBox.hidden = true;
  followupStatus.textContent = '';
  followupSendBtn.disabled = false;
  followupMicBtn.disabled = false;
  followupMicBtn.setAttribute('aria-pressed', 'false');
  followupMicBtn.textContent = '🎙️ NÓI';
  followupChips.forEach((chip) => { chip.disabled = false; });
}

function setFollowupBusy(isBusy) {
  followupRequestInProgress = isBusy;
  followupSendBtn.disabled = isBusy;
  followupMicBtn.disabled = isBusy;
  followupChips.forEach((chip) => { chip.disabled = isBusy; });
}

function getFollowupContext() {
  const result = currentResultData || {};
  return {
    messageText: currentResultText || textInput.value.trim(),
    alertLevel: result.alert_level || '',
    scenario: result.scenario || '',
    explanation: result.explanation || '',
    isSmsMessage: currentResultIsSmsMessage
  };
}

async function submitFollowupQuestion() {
  const question = followupInput.value.trim();
  if (question.length < 2) {
    followupStatus.textContent = 'Bạn hãy nhập hoặc nói câu hỏi muốn hỏi thêm.';
    followupInput.focus();
    return;
  }
  if (followupRequestInProgress) return;

  if (activeSpeechButton === followupTtsBtn) stopSpeaking();
  followupAnswerText.textContent = '';
  followupAnswerBox.hidden = true;
  followupStatus.textContent = 'Đang hỏi Trợ lý Lá Chắn...';
  setFollowupBusy(true);
  const requestSequence = ++followupRequestSequence;
  const context = getFollowupContext();
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  followupAbortController = controller;
  const timeoutId = window.setTimeout(() => {
    if (controller) controller.abort();
  }, 12000);

  try {
    let answer = '';
    let usedOfflineFallback = false;
    let answeredBy = '';
    try {
      const response = await fetch('/api/follow-up', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, context }),
        signal: controller ? controller.signal : undefined
      });
      if (!response.ok) throw new Error(`Máy chủ trả về mã ${response.status}.`);
      const payload = await response.json();
      if (!payload || typeof payload.answer !== 'string' || !payload.answer.trim()) {
        throw new Error('Máy chủ không trả lời được câu hỏi.');
      }
      answer = payload.answer.trim();
      answeredBy = payload.answered_by || '';
    } catch (error) {
      if (requestSequence !== followupRequestSequence) return;
      console.warn('Không thể hỏi máy chủ, dùng câu trả lời dự phòng trên thiết bị:', error);
      answer = FollowUpUtils.buildOfflineFollowUpAnswer(question, context);
      usedOfflineFallback = true;
    }

    if (requestSequence !== followupRequestSequence) return;
    followupAnswerText.textContent = answer;
    followupAnswerBox.hidden = false;
    followupStatus.textContent = usedOfflineFallback
      ? 'Mất kết nối máy chủ. Đây là lời khuyên dự phòng trên thiết bị.'
      : answeredBy === 'rule_engine'
        ? 'Trợ lý đang dùng hướng dẫn an toàn có sẵn.'
        : 'Trợ lý Lá Chắn đã trả lời.';
    speakStaticText(answer, null, followupTtsBtn);
  } finally {
    window.clearTimeout(timeoutId);
    if (followupAbortController === controller) followupAbortController = null;
    if (requestSequence === followupRequestSequence) setFollowupBusy(false);
  }
}

function setFollowupMicIdle() {
  followupMicBtn.classList.remove('is-listening');
  followupMicBtn.setAttribute('aria-pressed', 'false');
  followupMicBtn.textContent = '🎙️ NÓI';
}

function toggleFollowupSpeechInput() {
  if (followupRecognition) {
    try {
      followupRecognition.stop();
      followupStatus.textContent = 'Đã dừng nghe.';
    } catch (error) {
      console.error('Không thể dừng micro câu hỏi:', error);
      followupStatus.textContent = 'Không thể dừng micro. Hãy thử lại.';
    }
    return;
  }

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    followupStatus.textContent = 'Thiết bị chưa hỗ trợ nhận giọng nói. Bạn có thể nhập câu hỏi.';
    followupInput.focus();
    return;
  }

  cancelSpeechInput();
  stopSpeaking();
  const recognition = new Recognition();
  let heardQuestion = false;
  let recognitionError = null;
  followupInput.value = '';
  recognition.lang = 'vi-VN';
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  followupRecognition = recognition;
  followupMicBtn.classList.add('is-listening');
  followupMicBtn.setAttribute('aria-pressed', 'true');
  followupMicBtn.textContent = '🎙️ ĐANG NGHE — CHẠM ĐỂ DỪNG';
  followupStatus.textContent = 'Đang nghe. Nội dung bạn nói sẽ hiện trong ô câu hỏi.';

  recognition.onresult = (event) => {
    if (followupRecognition !== recognition) return;
    let transcript = '';
    for (let index = 0; index < event.results.length; index += 1) {
      transcript += event.results[index][0].transcript;
    }
    followupInput.value = transcript.trim();
    heardQuestion = followupInput.value.length > 0;
  };

  recognition.onerror = (event) => {
    if (followupRecognition !== recognition) return;
    recognitionError = event.error;
    if (event.error === 'aborted') return;
    followupStatus.textContent = event.error === 'not-allowed' || event.error === 'service-not-allowed'
      ? getMicrophonePermissionHelp()
      : event.error === 'no-speech'
        ? 'Chưa nghe thấy giọng nói. Hãy thử bấm NÓI lại hoặc nhập câu hỏi.'
        : 'Không sử dụng được micro lúc này. Bạn có thể nhập câu hỏi.';
  };

  recognition.onend = () => {
    if (followupRecognition !== recognition) return;
    followupRecognition = null;
    setFollowupMicIdle();
    if (heardQuestion && followupInput.value.trim().length >= 2) {
      followupStatus.textContent = 'Đã ghi lại câu hỏi. Đang gửi Trợ lý Lá Chắn...';
      submitFollowupQuestion();
    } else if (recognitionError === 'not-allowed' || recognitionError === 'service-not-allowed') {
      followupStatus.textContent = getMicrophonePermissionHelp();
    } else if (recognitionError === 'network') {
      followupStatus.textContent = 'Mạng nhận dạng giọng nói bị gián đoạn. Hãy thử lại hoặc nhập câu hỏi.';
    } else if (recognitionError === 'no-speech' || !heardQuestion) {
      followupStatus.textContent = 'Chưa nghe rõ. Hãy thử bấm NÓI lại hoặc nhập câu hỏi.';
    } else {
      followupStatus.textContent = 'Câu hỏi chưa đầy đủ. Hãy nói lại hoặc nhập câu hỏi.';
    }
  };

  try {
    recognition.start();
  } catch (error) {
    console.error('Không thể bắt đầu micro câu hỏi:', error);
    followupRecognition = null;
    setFollowupMicIdle();
    followupStatus.textContent = 'Không thể bật micro. Hãy nhập câu hỏi hoặc thử lại.';
  }
}

let nextAndroidSpeechRecognitionId = 0;
const androidSpeechRecognitionInstances = new Map();

window.onLaChanAndroidSpeechEvent = (requestId, eventName, value = '') => {
  const recognition = androidSpeechRecognitionInstances.get(String(requestId));
  if (!recognition) return;

  if (eventName === 'start') {
    recognition.onstart?.();
    recognition.onaudiostart?.();
  } else if (eventName === 'speechstart') {
    recognition.onspeechstart?.();
  } else if (eventName === 'speechend') {
    recognition.onspeechend?.();
  } else if (eventName === 'partial' || eventName === 'result') {
    if (eventName !== 'partial' || recognition.interimResults) {
      const result = [{ transcript: value }];
      result.isFinal = eventName === 'result';
      recognition.onresult?.({ results: [result], resultIndex: 0 });
    }
  } else if (eventName === 'error') {
    recognition.onerror?.({ error: value });
  } else if (eventName === 'end') {
    androidSpeechRecognitionInstances.delete(String(requestId));
    recognition.onend?.();
  }
};

class AndroidSpeechRecognition {
  constructor(bridge) {
    this.bridge = bridge;
    this.id = String(++nextAndroidSpeechRecognitionId);
    this.lang = 'vi-VN';
    this.continuous = false;
    this.interimResults = false;
    this.maxAlternatives = 1;
  }

  start() {
    androidSpeechRecognitionInstances.set(this.id, this);
    this.bridge.startRecognition(this.id, this.lang, this.interimResults);
  }

  stop() {
    this.bridge.stopRecognition(this.id);
  }

  abort() {
    androidSpeechRecognitionInstances.delete(this.id);
    this.bridge.abortRecognition(this.id);
  }
}

function createSpeechRecognition() {
  const androidBridge = window.LaChanSpeech;
  if (androidBridge &&
      typeof androidBridge.startRecognition === 'function') {
    return new AndroidSpeechRecognition(androidBridge);
  }

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return null;

  const recognition = new Recognition();
  recognition.lang = 'vi-VN';
  recognition.continuous = true;
  recognition.interimResults = true;
  return recognition;
}

function getMicrophonePermissionHelp() {
  if (/LaChanAndroidApp\/1\.0/.test(navigator.userAgent)) {
    return 'Hãy cấp quyền micro cho ứng dụng Lá Chắn trong cài đặt Android rồi thử lại.';
  }
  return 'Hãy cho phép quyền micro trong cài đặt trình duyệt rồi thử lại.';
}

function cancelFollowupSpeechInput() {
  if (!followupRecognition) return;
  const recognition = followupRecognition;
  followupRecognition = null;
  recognition.onresult = null;
  recognition.onerror = null;
  recognition.onend = null;
  setFollowupMicIdle();
  try {
    recognition.abort();
  } catch (error) {
    console.warn('Không thể hủy nhận giọng nói câu hỏi:', error);
  }
}

function setListeningState(listening) {
  speechInputBtn.classList.toggle('is-listening', listening);
  speechInputBtn.setAttribute('aria-pressed', String(listening));
  speechInputBtn.textContent = listening
    ? '🎙️ ĐANG NGHE — CHẠM ĐỂ DỪNG'
    : '🎙️ BẤM ĐỂ NÓI';
}

function finishSpeechInput() {
 setListeningState(false);

 if (speechRecognitionHadResult) {
   textInput.value = speechRecognitionResult;
   updateCharCount();
   speechInputStatus.textContent = 'Đã ghi lại nội dung. Hãy xem lại, sửa chỗ chưa đúng rồi bấm “Kiểm tra tin nhắn”.';
 } else if (speechRecognitionError === 'not-allowed') {
   speechInputStatus.textContent = 'Chưa được cấp quyền dùng micro. ' + getMicrophonePermissionHelp();
 } else if (speechRecognitionError === 'service-not-allowed') {
   speechInputStatus.textContent = 'Thiết bị chưa thể nhận dạng giọng nói. Bạn có thể dán tin nhắn vào ô nhập.';
 } else if (speechRecognitionError === 'audio-capture') {
   speechInputStatus.textContent = 'Không thu được âm thanh từ micro. Hãy kiểm tra micro rồi thử lại.';
 } else if (speechRecognitionError === 'network') {
   speechInputStatus.textContent = 'Không kết nối được để nhận dạng giọng nói. Hãy kiểm tra mạng rồi thử lại, hoặc dán tin nhắn.';
 } else if (speechRecognitionError === 'no-speech') {
   speechInputStatus.textContent = 'Chưa nghe rõ giọng nói. Hãy chạm nút micro để thử lại, hoặc dán tin nhắn.';
 } else if (speechRecognitionError === 'aborted') {
   speechInputStatus.textContent = 'Lượt nghe đã dừng. Hãy chạm nút micro để thử lại.';
 } else if (speechRecognitionError === 'no-match') {
   speechInputStatus.textContent = 'Đã nghe thấy giọng nói nhưng chưa nhận ra chữ. Hãy nói chậm, rõ rồi thử lại.';
 } else if (speechRecognitionSpeechDetected) {
   speechInputStatus.textContent = 'Đã nghe thấy giọng nói nhưng chưa nhận ra chữ. Hãy nói chậm, rõ rồi thử lại.';
 } else if (!speechRecognitionHadResult) {
   speechInputStatus.textContent = 'Chưa nghe rõ giọng nói. Hãy chạm nút micro để thử lại, hoặc dán tin nhắn.';
 } else {
   speechInputStatus.textContent = 'Chưa nhận được nội dung. Bạn hãy thử nói lại hoặc dán tin nhắn.';
 }
}

function delaySpeechInputRearm() {
  if (speechRecognitionCooldownTimer) {
    window.clearTimeout(speechRecognitionCooldownTimer);
  }
  speechInputBtn.disabled = true;
  speechInputBtn.classList.remove('is-listening');
  speechInputBtn.setAttribute('aria-pressed', 'false');
  speechInputBtn.textContent = '🎙️ BẤM ĐỂ NÓI';
  speechRecognitionCooldownTimer = window.setTimeout(() => {
    speechRecognitionCooldownTimer = null;
    speechInputBtn.disabled = false;
    setListeningState(false);
  }, SPEECH_INPUT_REARM_DELAY);
}

function finishAndRearmSpeechInput() {
  finishSpeechInput();
  delaySpeechInputRearm();
}

function clearSpeechInputTimers() {
  if (speechRecognitionStopTimer) {
    window.clearTimeout(speechRecognitionStopTimer);
    speechRecognitionStopTimer = null;
  }
  if (speechRecognitionSilenceTimer) {
    window.clearTimeout(speechRecognitionSilenceTimer);
    speechRecognitionSilenceTimer = null;
  }
}

function scheduleSpeechInputSilenceTimer(recognition, timeoutOverride) {
  if (speechRecognitionSilenceTimer) {
    window.clearTimeout(speechRecognitionSilenceTimer);
  }
  const idleLimit = timeoutOverride || (speechRecognitionHadResult ? SPEECH_INPUT_PAUSE_DELAY : 12000);
  speechRecognitionSilenceTimer = window.setTimeout(() => {
    if (speechRecognition !== recognition) return;
    if (!speechRecognitionHadResult && !speechRecognitionSpeechDetected && !speechRecognitionError) {
      speechRecognitionError = 'no-speech';
    }
    stopSpeechInputSession(recognition);
  }, idleLimit);
}

function startSpeechInputSession(previousText = '') {
  if (speechRecognitionCooldownTimer) {
    speechInputStatus.textContent = 'Micro đang chuẩn bị, bạn bấm lại sau một tích tắc nhé.';
    return;
  }
  // Luôn tạo phiên nhận diện mới hoàn toàn để tránh lỗi trình duyệt kẹt sau lần nói đầu tiên
  const recognition = createSpeechRecognition();
  if (!recognition) {
    speechRecognition = null;
    speechRecognitionEngine = null;
    speechInputStatus.textContent = 'Trình duyệt này chưa hỗ trợ nhận dạng giọng nói. Bạn có thể dán tin nhắn vào ô nhập.';
    textInput.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return;
  }

  recognition.continuous = true;
  speechRecognitionEngine = recognition;
  speechRecognition = recognition;
 speechRecognitionError = null;
 speechRecognitionHadResult = false;
 speechRecognitionSpeechDetected = false;
 setListeningState(true);
 speechInputStatus.textContent = previousText
   ? 'Đang nghe tiếp. Nội dung bạn nói sẽ được nối vào ô nhập.'
   : 'Đang nghe. Micro sẽ đợi khoảng 2,5 giây im lặng rồi mới tự dừng.';

 recognition.onresult = (event) => {
   if (speechRecognition !== recognition) return;
   let transcript = '';
   for (let index = 0; index < event.results.length; index += 1) {
     transcript += event.results[index][0].transcript;
   }
   const currentTranscript = transcript.trim();
   if (currentTranscript) speechRecognitionHadResult = true;
   speechRecognitionResult = [previousText, currentTranscript].filter(Boolean).join(' ');
   textInput.value = speechRecognitionResult;
   updateCharCount();
   scheduleSpeechInputSilenceTimer(recognition, SPEECH_INPUT_PAUSE_DELAY);
 };

 recognition.onstart = () => {
   if (speechRecognition === recognition) {
      speechInputStatus.textContent = 'Micro đã bật. Hãy nói để chữ xuất hiện trong ô nhập.';
   }
 };

 recognition.onaudiostart = () => {
   if (speechRecognition === recognition) {
     speechInputStatus.textContent = 'Micro đang thu âm. Hãy nói rõ vào điện thoại.';
   }
 };

 recognition.onspeechstart = () => {
   if (speechRecognition !== recognition) return;
   speechRecognitionSpeechDetected = true;
   speechInputStatus.textContent = 'Đã phát hiện giọng nói, đang chuyển thành chữ...';
   scheduleSpeechInputSilenceTimer(recognition, 10000);
 };

 recognition.onspeechend = () => {
   if (speechRecognition !== recognition) return;
   speechInputStatus.textContent = 'Đã ngừng nói, đang hoàn tất nhận dạng...';
   scheduleSpeechInputSilenceTimer(recognition, SPEECH_INPUT_PAUSE_DELAY);
 };

 recognition.onnomatch = () => {
   if (speechRecognition === recognition) {
     speechRecognitionError = 'no-match';
     speechInputStatus.textContent = 'Micro đã nhận âm thanh nhưng chưa nhận ra từ nào.';
   }
 };

 recognition.onerror = (event) => {
   if (speechRecognition !== recognition) return;
   speechRecognitionError = event.error === 'no-speech' && speechRecognitionSpeechDetected
     ? 'no-match'
     : event.error;
   if (event.error === 'not-allowed') {
     speechInputStatus.textContent = 'Micro chưa được cấp quyền. ' + getMicrophonePermissionHelp();
   } else if (event.error === 'audio-capture') {
     speechInputStatus.textContent = 'Không thu được âm thanh từ micro. Hãy kiểm tra micro rồi thử lại.';
   } else if (event.error === 'service-not-allowed') {
     speechInputStatus.textContent = 'Thiết bị chưa thể nhận dạng giọng nói. Bạn có thể dán tin nhắn vào ô nhập.';
   } else if (event.error === 'network') {
     speechInputStatus.textContent = 'Không kết nối được để nhận dạng giọng nói. Hãy kiểm tra mạng rồi thử lại, hoặc dán tin nhắn.';
   } else if (event.error !== 'aborted') {
     speechInputStatus.textContent = 'Chưa nghe rõ giọng nói. Hãy chạm nút micro để thử lại, hoặc dán tin nhắn.';
   }
 };

 recognition.onend = () => {
   if (speechRecognition !== recognition) return;
   speechRecognition = null;
   if (speechRecognitionEngine === recognition) speechRecognitionEngine = null;
   clearSpeechInputTimers();
   if (!speechRecognitionHadResult && !speechRecognitionSpeechDetected && !speechRecognitionError) {
     speechRecognitionError = 'no-speech';
   }
   recognition.onresult = null;
   recognition.onstart = null;
   recognition.onaudiostart = null;
   recognition.onspeechstart = null;
   recognition.onspeechend = null;
   recognition.onnomatch = null;
   recognition.onerror = null;
   recognition.onend = null;
   finishAndRearmSpeechInput();
 };

 try {
   scheduleSpeechInputSilenceTimer(recognition);
   recognition.start();
 } catch (error) {
   if (speechRecognition === recognition) speechRecognition = null;
   if (speechRecognitionEngine === recognition) speechRecognitionEngine = null;
   clearSpeechInputTimers();
   speechRecognitionError = 'start-failed';
   finishAndRearmSpeechInput();
   speechInputStatus.textContent = 'Không bật được micro. ' + getMicrophonePermissionHelp();
   console.error('Không thể bắt đầu nhận dạng giọng nói:', error);
 }
}

function forceFinishSpeechInput(recognition) {
 if (speechRecognition !== recognition) return;
 speechRecognition = null;
 if (speechRecognitionEngine === recognition) speechRecognitionEngine = null;
 clearSpeechInputTimers();
 if (!speechRecognitionHadResult && !speechRecognitionSpeechDetected && !speechRecognitionError) {
   speechRecognitionError = 'no-speech';
 }
 recognition.onresult = null;
 recognition.onstart = null;
 recognition.onaudiostart = null;
 recognition.onspeechstart = null;
 recognition.onspeechend = null;
 recognition.onnomatch = null;
 recognition.onerror = null;
 recognition.onend = null;
 try {
   recognition.abort();
 } catch (error) {
   console.warn('Không thể hủy phiên nhận dạng giọng nói:', error);
 }
 finishAndRearmSpeechInput();
}

function stopSpeechInputSession(recognition) {
 if (speechRecognition !== recognition) return;
 clearSpeechInputTimers();
 speechInputStatus.textContent = 'Đang kết thúc nghe...';
 speechRecognitionStopTimer = window.setTimeout(() => {
   forceFinishSpeechInput(recognition);
 }, 1800);
 try {
   recognition.stop();
 } catch (error) {
   console.error('Không thể dừng nhận dạng giọng nói:', error);
   forceFinishSpeechInput(recognition);
 }
}

speechInputBtn.addEventListener('click', () => {
 if (speechRecognition) {
   stopSpeechInputSession(speechRecognition);
    return;
  }

 cancelFollowupSpeechInput();
 stopSpeaking();
 speechRecognitionResult = textInput.value.trim();
  speechRecognitionError = null;
 startSpeechInputSession(speechRecognitionResult);
});

function cancelSpeechInput() {
  const recognition = speechRecognition;
 clearSpeechInputTimers();
  speechRecognition = null;
  speechRecognitionResult = '';
  speechRecognitionError = null;
 speechRecognitionHadResult = false;
 speechRecognitionSpeechDetected = false;
  setListeningState(false);
  speechInputStatus.textContent = '';
 if (recognition) {
   if (speechRecognitionEngine === recognition) speechRecognitionEngine = null;
   recognition.onresult = null;
   recognition.onstart = null;
   recognition.onaudiostart = null;
   recognition.onspeechstart = null;
   recognition.onspeechend = null;
   recognition.onnomatch = null;
   recognition.onerror = null;
   recognition.onend = null;
   try {
     recognition.abort();
   } catch (error) {
     console.warn('Không thể hủy nhận dạng giọng nói:', error);
   }
   delaySpeechInputRearm();
 }
}

const SMS_REPEAT_QUESTION = 'Bạn có muốn nghe lại không? Hãy nói CÓ hoặc KHÔNG.';
const SMS_UNCLEAR_PROMPT = 'Chưa nghe rõ, bạn vui lòng nói CÓ hoặc KHÔNG, hoặc bấm nút trên màn hình.';

function setSmsVoiceStatus(message, listening = false) {
  smsDemoVoiceStatus.textContent = message;
  smsDemoMicStatus.classList.toggle('is-listening', listening);
  smsDemoMicStatus.setAttribute('aria-label', listening ? 'Micro đang nghe' : message);
  const showOnPage = !smsDemoDialog.open && smsVoiceFlowActive;
  smsVoicePageStatus.hidden = !showOnPage;
  smsVoicePageStatus.textContent = message;
  smsVoicePageStatus.classList.toggle('is-listening', listening);
  smsVoicePageActions.hidden = !showOnPage || smsVoiceStage !== 'repeat';
}

function normalizeVoiceCommand(text) {
  return text.toLocaleLowerCase('vi-VN')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifySmsVoiceCommand(text) {
  const command = normalizeVoiceCommand(text);
  if (!command) return null;

  if (/\b(khong|bo qua|thoi)\b/.test(command)) return 'no';
  if (/\b(co|dong y|kiem tra)\b/.test(command)) return 'yes';
  return null;
}

function isCurrentSmsVoiceFlow(flowToken, stage) {
  return smsVoiceFlowActive &&
    flowToken === smsVoiceFlowToken &&
    (!stage || smsVoiceStage === stage);
}

function beginSmsVoiceFlow(stage) {
  smsVoiceFlowToken += 1;
  smsVoiceFlowActive = true;
  smsVoiceStage = stage;
  smsVoiceRetryCount = 0;
  return smsVoiceFlowToken;
}

function clearSmsVoicePromptEndTimer() {
  if (smsVoicePromptEndTimer === null) return;
  window.clearTimeout(smsVoicePromptEndTimer);
  smsVoicePromptEndTimer = null;
}

function startSmsVoiceRecognition(stage, flowToken = smsVoiceFlowToken) {
  if (!isCurrentSmsVoiceFlow(flowToken, stage) ||
      (stage === 'initial' && !smsDemoDialog.open)) return;
  clearSmsVoicePromptEndTimer();

  const recognition = createSpeechRecognition();
  if (!recognition) {
    setSmsVoiceStatus('Trình duyệt không hỗ trợ micro. Hãy chọn một nút trên màn hình.');
    return;
  }

  recognition.continuous = false;
  recognition.interimResults = false;
  smsVoiceRecognition = recognition;
  smsVoiceStage = stage;
  smsVoiceCommand = null;
  smsVoiceError = null;
  setSmsVoiceStatus('Đang nghe. Nói CÓ hoặc KHÔNG.', true);

  recognition.onresult = (event) => {
    if (smsVoiceRecognition !== recognition || !isCurrentSmsVoiceFlow(flowToken, stage)) return;
    const transcript = Array.from(event.results)
      .map((result) => result[0]?.transcript || '')
      .join(' ')
      .trim();
    smsVoiceCommand = classifySmsVoiceCommand(transcript);
  };

  recognition.onerror = (event) => {
    if (smsVoiceRecognition !== recognition || !isCurrentSmsVoiceFlow(flowToken, stage)) return;
    smsVoiceError = event.error;
  };

  recognition.onend = () => {
    if (smsVoiceRecognition !== recognition || !isCurrentSmsVoiceFlow(flowToken, stage)) return;
    smsVoiceRecognition = null;
    smsDemoMicStatus.classList.remove('is-listening');

    const command = smsVoiceCommand;
    const error = smsVoiceError;
    smsVoiceCommand = null;
    smsVoiceError = null;

    if (command) {
      smsVoiceRetryCount = 0;
      handleSmsVoiceCommand(command, stage, flowToken);
    } else if (error === 'not-allowed' || error === 'service-not-allowed') {
      setSmsVoiceStatus('Micro chưa được cấp quyền. Hãy chọn một nút trên màn hình.');
    } else if (error === 'audio-capture') {
      setSmsVoiceStatus('Không thu được âm thanh từ micro. Hãy chọn một nút trên màn hình.');
    } else if (error === 'aborted') {
      setSmsVoiceStatus('Hãy nói CÓ hoặc KHÔNG, hoặc chọn một nút.');
    } else {
      repeatSmsVoicePrompt(stage, flowToken);
    }
  };

  try {
    recognition.start();
  } catch (error) {
    smsVoiceRecognition = null;
    smsDemoMicStatus.classList.remove('is-listening');
    setSmsVoiceStatus('Không thể bật micro. Hãy chọn một nút trên màn hình.');
    console.error('Không thể bắt đầu nhận dạng khẩu lệnh SMS:', error);
  }
}

function stopSmsVoiceRecognition() {
  if (!smsVoiceRecognition) return;
  const recognition = smsVoiceRecognition;
  smsVoiceRecognition = null;
  recognition.stop();
  smsDemoMicStatus.classList.remove('is-listening');
}

function speakSmsPrompt(text, stage, flowToken) {
  if (!isCurrentSmsVoiceFlow(flowToken, stage) ||
      (stage === 'initial' && !smsDemoDialog.open)) return;

  clearSmsVoicePromptEndTimer();
  setSmsVoiceStatus('Đang đọc câu hỏi...');
  let recognitionStarted = false;
  const startRecognition = () => {
    if (recognitionStarted || !isCurrentSmsVoiceFlow(flowToken, stage)) return;
    recognitionStarted = true;
    clearSmsVoicePromptEndTimer();
    if (stage !== 'initial' || smsDemoDialog.open) {
      startSmsVoiceRecognition(stage, flowToken);
    }
  };

  speakStaticText(text, () => {
    startRecognition();
  });

  if (hasNativeSpeechOutput()) {
    const wordCount = text.trim().split(/\s+/).length;
    const fallbackDelay = Math.max(3000, wordCount * 340 + 1200);
    smsVoicePromptEndTimer = window.setTimeout(startRecognition, fallbackDelay);
  }
}

function repeatSmsVoicePrompt(stage, flowToken) {
  if (!isCurrentSmsVoiceFlow(flowToken, stage)) return;
  smsVoiceRetryCount += 1;
  if (smsVoiceRetryCount > 1) {
    setSmsVoiceStatus('Hãy chọn một nút trên màn hình.');
    return;
  }

  speakSmsPrompt(SMS_UNCLEAR_PROMPT, stage, flowToken);
}

function handleSmsVoiceCommand(command, stage, flowToken = smsVoiceFlowToken) {
  if (!isCurrentSmsVoiceFlow(flowToken, stage)) return;
  stopSmsVoiceRecognition();
  if (stage === 'initial') {
    if (command === 'yes') acceptSmsDemo();
    else dismissSmsDemo();
    return;
  }

  if (command === 'yes') {
    setSmsVoiceStatus('Đang đọc lại kết quả...');
    const actionToken = endSmsVoiceFlow(flowToken);
    smsVoicePageActions.hidden = true;
    speakStaticText(getResultSpeechText(), () => {
      if (smsVoiceFlowToken === actionToken) smsVoicePageStatus.hidden = true;
    });
  } else {
    endSmsVoiceFlow(flowToken);
  }
}

function speakSmsDemoResult(askToRepeat, flowToken) {
  if (askToRepeat && !isCurrentSmsVoiceFlow(flowToken, 'analysis')) return;
  if (!hasNativeSpeechOutput() && !hasSpeechSynthesisSupport()) {
    setSmsVoiceStatus('Trình duyệt không hỗ trợ đọc giọng nói. Bạn có thể bấm nút nghe kết quả.');
    if (askToRepeat) cancelSmsVoiceFlow();
    return;
  }

  speakStaticText(getResultSpeechText(), () => {
    if (!askToRepeat || !isCurrentSmsVoiceFlow(flowToken, 'analysis')) return;
    smsVoiceRetryCount = 0;
    smsVoiceStage = 'repeat';
    speakSmsPrompt(SMS_REPEAT_QUESTION, 'repeat', flowToken);
  });
}

function acceptSmsDemo() {
  if (!isCurrentSmsVoiceFlow(smsVoiceFlowToken, 'initial') || !smsDemoDialog.open) return;
  const flowToken = smsVoiceFlowToken;
  smsVoiceStage = 'analysis';
  stopSmsVoiceRecognition();
  if (smsDemoDialog.open) {
    smsDemoCloseEventsToIgnore += 1;
    smsDemoDialog.close();
  }

  const textToAnalyze = pendingNotificationContent;
  if (!textToAnalyze) {
    cancelSmsVoiceFlow();
    return;
  }
  const isSmsMessage = pendingNotificationIsSmsMessage;
  pendingNotificationContent = null;
  pendingNotificationSender = null;
  pendingNotificationIsSmsMessage = false;

  startNewCheck({ keepSmsVoiceFlow: true });
  textInput.value = textToAnalyze;
  updateCharCount();
  handleAnalyze({ voiceDemo: true, isSmsMessage, smsVoiceFlowToken: flowToken });
}

function dismissSmsDemo() {
  cancelSmsVoiceFlow();
  setSmsVoiceStatus('Đã bỏ qua tin nhắn này.');
}

window.triggerNotificationInquiry = function ({ sender = 'Người gửi lạ', content = '', isSmsMessage = false }) {
  if (typeof smsDemoDialog.showModal !== 'function') return;

  cancelSmsVoiceFlow();
  cancelSpeechInput();
  stopSpeaking();

  pendingNotificationContent = content;
  pendingNotificationSender = sender;
  pendingNotificationIsSmsMessage = isSmsMessage === true;

  const titleEl = document.getElementById('smsDemoTitle');
  if (titleEl) titleEl.textContent = `Tin nhắn từ: ${sender}`;
  smsDemoDescription.textContent =
    'Nội dung được lấy từ thông báo trên điện thoại. Chỉ gửi để phân tích nếu bạn chọn “Kiểm tra”.';

  const questionEl = document.getElementById('smsDemoQuestion');
  const questionText = `Bạn vừa nhận được tin nhắn từ ${sender}. Bạn có muốn kiểm tra không? Hãy nói CÓ hoặc KHÔNG, hoặc chạm một nút bên dưới.`;
  if (questionEl) questionEl.textContent = questionText;

  beginSmsVoiceFlow('initial');
  smsDemoDialog.showModal();
  speakSmsPrompt(questionText, 'initial', smsVoiceFlowToken);
  smsDemoAcceptBtn.focus();
};

function cancelSmsVoiceFlow({ keepSpeech = false } = {}) {
  clearSmsVoicePromptEndTimer();
  smsVoiceFlowToken += 1;
  smsVoiceFlowActive = false;
  smsVoiceStage = null;
  smsVoiceRetryCount = 0;
  smsVoiceCommand = null;
  smsVoiceError = null;
  stopSmsVoiceRecognition();
  if (!keepSpeech) stopSpeaking();
  pendingNotificationContent = null;
  pendingNotificationSender = null;
  pendingNotificationIsSmsMessage = false;
  if (smsDemoDialog.open) {
    smsDemoCloseEventsToIgnore += 1;
    smsDemoDialog.close();
  }
  smsVoicePageStatus.hidden = true;
  smsVoicePageActions.hidden = true;
}

smsDemoAcceptBtn.addEventListener('click', acceptSmsDemo);
smsDemoDismissBtn.addEventListener('click', dismissSmsDemo);
smsVoiceRepeatYesBtn.addEventListener('click', () => handleSmsVoiceCommand('yes', 'repeat'));
smsVoiceRepeatNoBtn.addEventListener('click', () => handleSmsVoiceCommand('no', 'repeat'));
smsDemoDialog.addEventListener('close', () => {
  if (smsDemoCloseEventsToIgnore > 0) {
    smsDemoCloseEventsToIgnore -= 1;
    return;
  }
  cancelSmsVoiceFlow();
});
smsDemoDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  cancelSmsVoiceFlow();
});

function endSmsVoiceFlow(flowToken) {
  if (flowToken !== smsVoiceFlowToken) return null;
  clearSmsVoicePromptEndTimer();
  smsVoiceFlowToken += 1;
  smsVoiceFlowActive = false;
  smsVoiceStage = null;
  smsVoiceRetryCount = 0;
  smsVoiceCommand = null;
  smsVoiceError = null;
  smsVoicePageActions.hidden = true;
  smsVoicePageStatus.hidden = true;
  stopSmsVoiceRecognition();
  stopSpeaking();
  return smsVoiceFlowToken;
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  if (smsVoiceFlowActive || smsVoiceRecognition) cancelSmsVoiceFlow();
  else stopSpeaking();
});

window.addEventListener('pagehide', () => {
  if (smsVoiceFlowActive || smsVoiceRecognition) cancelSmsVoiceFlow();
  stopSpeaking();
});

// ==========================================================================
// CÁC NÚT ĐIỀU KHIỂN: KIỂM TRA LẠI
// ==========================================================================

// Kiểm tra tin nhắn khác
resetBtn.addEventListener('click', () => {
  startNewCheck();
});

function startNewCheck(options = {}) {
  if (!options.keepSmsVoiceFlow) cancelSmsVoiceFlow();
  cancelSpeechInput();
  speechInputStatus.textContent = '';
  stopSpeaking();
  removeImgBtn.click();
  textInput.value = '';
  updateCharCount();
  resultCard.style.display = 'none';
  syncSlowRulesVisibility();
  emergencyCallLink.hidden = true;
  if (emergencyFamilyBtn) emergencyFamilyBtn.hidden = true;
  if (linkThreatContainer) linkThreatContainer.hidden = true;
  if (emergencyFamilyBtn) emergencyFamilyBtn.hidden = true;
  if (linkThreatContainer) linkThreatContainer.hidden = true;
  resetBtn.style.display = 'none';
  currentHistoryId = null;
  updateHistorySelection();
  if (!tabBtns[0].classList.contains('active')) tabBtns[0].click();
  closeMobileSidebar();
  textInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
  textInput.focus();
}

function showHistoryError(message) {
  historyStatus.textContent = message;
  console.error(message);
}

function persistHistory() {
  try {
    MessageHistory.save(window.localStorage, historyItems);
    historyStatus.textContent = '';
  } catch (error) {
    showHistoryError('Không thể lưu lịch sử trên thiết bị này. Bạn vẫn có thể tiếp tục kiểm tra.');
  }
}

function saveHistoryEntry(text, result) {
  const entry = MessageHistory.createEntry(text, result, new Date());
  historyItems = [entry, ...historyItems].slice(0, MessageHistory.MAX_ITEMS);
  currentHistoryId = entry.id;
  persistHistory();
  renderHistoryList();
}

function formatHistoryTime(createdAt) {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(date);
}

function getHistoryLevel(alertLevel) {
  if (alertLevel === 'NGUY HIỂM CAO') return { icon: '🔴', label: 'Nguy hiểm cao' };
  if (alertLevel === 'CÓ DẤU HIỆU ĐÁNG NGỜ') return { icon: '🟠', label: 'Có dấu hiệu đáng ngờ' };
  return { icon: '🔵', label: 'Chưa thấy dấu hiệu rõ' };
}

function renderHistoryList() {
  historyList.replaceChildren();

  if (historyItems.length === 0) {
    const emptyMessage = document.createElement('p');
    emptyMessage.className = 'history-empty';
    emptyMessage.textContent = 'Chưa có tin nhắn nào được kiểm tra.';
    historyList.appendChild(emptyMessage);
    return;
  }

  historyItems.forEach((item) => {
    const level = getHistoryLevel(item.result.alert_level);
    const row = document.createElement('div');
    row.className = 'history-row';
    row.setAttribute('role', 'listitem');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'history-item';
    button.setAttribute('aria-label', `${level.label}: ${item.text.slice(0, 100)}. ${formatHistoryTime(item.createdAt)}`);
    if (item.id === currentHistoryId) button.setAttribute('aria-current', 'true');

    const icon = document.createElement('span');
    icon.className = 'history-level-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = level.icon;

    const copy = document.createElement('span');
    copy.className = 'history-item-copy';
    const excerpt = document.createElement('span');
    excerpt.className = 'history-excerpt';
    excerpt.textContent = item.text.replace(/\s+/g, ' ').trim();
    const time = document.createElement('time');
    time.className = 'history-time';
    time.dateTime = item.createdAt;
    time.textContent = formatHistoryTime(item.createdAt);
    copy.append(excerpt, time);
    button.append(icon, copy);
    button.addEventListener('click', () => restoreHistoryEntry(item));
    row.appendChild(button);
    historyList.appendChild(row);
  });
}

function updateHistorySelection() {
  historyList.querySelectorAll('.history-item').forEach((item, index) => {
    if (historyItems[index] && historyItems[index].id === currentHistoryId) {
      item.setAttribute('aria-current', 'true');
    } else {
      item.removeAttribute('aria-current');
    }
  });
}

function restoreHistoryEntry(item) {
  stopSpeaking();
  removeImgBtn.click();
  currentHistoryId = item.id;
  textInput.value = item.text;
  updateCharCount();
  if (!tabBtns[0].classList.contains('active')) tabBtns[0].click();
  renderResult(item.result, {
    saveHistory: false,
    isSmsMessage: item.result.is_sms_message === true
  });
  updateHistorySelection();
  closeMobileSidebar();
}

function openMobileSidebar() {
  document.body.classList.add('sidebar-open');
  sidebarBackdrop.hidden = false;
  sidebarMenuBtn.setAttribute('aria-expanded', 'true');
  sidebarMenuBtn.setAttribute('aria-label', 'Đóng lịch sử kiểm tra');
}

function closeMobileSidebar() {
  document.body.classList.remove('sidebar-open');
  sidebarBackdrop.hidden = true;
  sidebarMenuBtn.setAttribute('aria-expanded', 'false');
  sidebarMenuBtn.setAttribute('aria-label', 'Mở lịch sử kiểm tra');
}

function updateNotificationSettingsStatus() {
  const bridge = window.LaChanSpeech;
  if (!bridge || typeof bridge.hasNotificationAccess !== 'function') {
    notificationSettingsStatus.textContent =
      'Để nhận tin nhắn khi bạn đang ở ứng dụng khác, hãy dùng app Android và bật quyền nhận thông báo.';
    notificationAccessBtn.textContent = 'Chỉ dùng được trong app Android';
    return;
  }

  const hasAccess = bridge.hasNotificationAccess();
  const hasDisplayPermission = typeof bridge.hasNotificationDisplayPermission !== 'function' ||
    bridge.hasNotificationDisplayPermission();
  if (!hasAccess) {
    notificationSettingsStatus.textContent =
      'Bạn chưa bật quyền Truy cập thông báo. Bật quyền này để Lá Chắn nhận tin nhắn mới.';
    notificationAccessBtn.textContent = 'Mở cài đặt quyền nhận tin';
    return;
  }
  if (!hasDisplayPermission) {
    notificationSettingsStatus.textContent =
      'Bạn đã bật quyền nhận tin, nhưng Android chưa cho phép Lá Chắn hiện thông báo.';
    notificationAccessBtn.textContent = 'Mở cài đặt thông báo';
    return;
  }
  if (notificationPresentationMode.value === 'fullscreen' &&
      typeof bridge.canUseFullScreenIntent === 'function' &&
      !bridge.canUseFullScreenIntent()) {
    notificationSettingsStatus.textContent =
      'Android chưa cho phép mở toàn màn hình; Lá Chắn sẽ dùng thông báo nhỏ thay thế.';
    notificationAccessBtn.textContent = 'Mở cài đặt toàn màn hình';
    return;
  }

  notificationSettingsStatus.textContent = notificationPresentationMode.value === 'fullscreen'
    ? 'Đã bật quyền nhận tin. Khi bạn rời app, cảnh báo sẽ mở toàn màn hình nếu Android cho phép.'
    : 'Đã bật quyền nhận tin. Khi bạn rời app, Lá Chắn sẽ hiện thông báo nhỏ.';
  notificationAccessBtn.textContent = 'Quản lý quyền nhận tin';
}

function initializeNotificationSettings() {
  let mode = 'notification';
  const bridge = window.LaChanSpeech;
  try {
    if (bridge && typeof bridge.getNotificationPresentationMode === 'function') {
      mode = bridge.getNotificationPresentationMode();
    } else {
      mode = window.localStorage.getItem('laChanNotificationPresentationMode') || mode;
    }
  } catch (error) {
    notificationSettingsStatus.textContent = 'Không đọc được lựa chọn cảnh báo trên thiết bị này.';
    console.error('Không thể tải cài đặt cảnh báo thông báo:', error);
  }
  notificationPresentationMode.value = mode === 'fullscreen' ? 'fullscreen' : 'notification';
  updateNotificationSettingsStatus();
}

notificationPresentationMode.addEventListener('change', () => {
  const mode = notificationPresentationMode.value === 'fullscreen' ? 'fullscreen' : 'notification';
  const bridge = window.LaChanSpeech;
  try {
    window.localStorage.setItem('laChanNotificationPresentationMode', mode);
  } catch (error) {
    notificationSettingsStatus.textContent = 'Không lưu được lựa chọn trên thiết bị này.';
    console.error('Không thể lưu cài đặt cảnh báo thông báo:', error);
    return;
  }
  if (bridge && typeof bridge.setNotificationPresentationMode === 'function') {
    bridge.setNotificationPresentationMode(mode);
  }
  updateNotificationSettingsStatus();
});

notificationAccessBtn.addEventListener('click', () => {
  const bridge = window.LaChanSpeech;
  if (!bridge || typeof bridge.hasNotificationAccess !== 'function') {
    notificationSettingsStatus.textContent =
      'Cài đặt nhận tin tự động chỉ có trong app Android Lá Chắn.';
    return;
  }

  if (notificationPresentationMode.value === 'fullscreen' &&
      typeof bridge.canUseFullScreenIntent === 'function' &&
      !bridge.canUseFullScreenIntent()) {
    if (typeof bridge.openFullScreenIntentSettings === 'function') {
      bridge.openFullScreenIntentSettings();
    }
    return;
  }

  if (bridge.hasNotificationAccess() &&
      typeof bridge.hasNotificationDisplayPermission === 'function' &&
      !bridge.hasNotificationDisplayPermission()) {
    if (typeof bridge.openAppNotificationSettings === 'function') {
      bridge.openAppNotificationSettings();
    }
    return;
  }
  if (typeof bridge.openNotificationAccessSettings === 'function') {
    bridge.openNotificationAccessSettings();
  }
});

window.addEventListener('focus', updateNotificationSettingsStatus);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') updateNotificationSettingsStatus();
});

sidebarMenuBtn.addEventListener('click', () => {
  if (document.body.classList.contains('sidebar-open')) closeMobileSidebar();
  else openMobileSidebar();
});

sidebarBackdrop.addEventListener('click', closeMobileSidebar);
sidebarCloseBtn.addEventListener('click', closeMobileSidebar);

sidebarCollapseBtn.addEventListener('click', () => {
  const isCollapsed = document.body.classList.toggle('sidebar-collapsed');
  sidebarCollapseBtn.setAttribute('aria-expanded', String(!isCollapsed));
  sidebarCollapseBtn.setAttribute('aria-label', isCollapsed ? 'Mở rộng thanh lịch sử' : 'Thu gọn thanh lịch sử');
});

newCheckBtn.addEventListener('click', startNewCheck);

clearHistoryBtn.addEventListener('click', () => {
  if (historyItems.length === 0) return;
  if (!window.confirm('Bạn có chắc muốn xóa toàn bộ lịch sử kiểm tra trên thiết bị này không?')) return;

  historyItems = [];
  currentHistoryId = null;
  persistHistory();
  renderHistoryList();
});

function initializeHistory() {
  try {
    historyItems = MessageHistory.load(window.localStorage);
    renderHistoryList();
  } catch (error) {
    historyItems = [];
    renderHistoryList();
    showHistoryError('Không thể đọc lịch sử trên thiết bị này. Các lần kiểm tra hiện tại vẫn hoạt động bình thường.');
  }
}

// Cỡ chữ
function updateFontSize(nextSize) {
  currentFontSize = Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, nextSize));
  document.documentElement.style.setProperty('--base-size', `${currentFontSize}px`);
  fontSizeIndicator.textContent = 'A';
  fontSizeIndicator.setAttribute('aria-label', `Cỡ chữ hiện tại: ${currentFontSize} pixel`);
  fontDecreaseBtn.disabled = currentFontSize === MIN_FONT_SIZE;
  fontIncreaseBtn.disabled = currentFontSize === MAX_FONT_SIZE;
}

fontDecreaseBtn.addEventListener('click', () => updateFontSize(currentFontSize - 4));
fontIncreaseBtn.addEventListener('click', () => updateFontSize(currentFontSize + 4));

// Chế độ tương phản cao
themeBtn.addEventListener('click', () => {
  document.body.classList.toggle('dark-mode');
  const isDarkMode = document.body.classList.contains('dark-mode');
  themeBtn.setAttribute('aria-pressed', String(isDarkMode));
  themeBtn.setAttribute(
    'aria-label',
    isDarkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'
  );
});

// Khởi động
window.addEventListener('DOMContentLoaded', () => {
  checkSystemStatus();
  updateCharCount();
  resetBtn.style.display = 'none';
  updateFontSize(currentFontSize);
  initializeHistory();
  initializeNotificationSettings();
  initFamilyPhoneFeatures();
  loadScamTrends();
});

// ==========================================================================
// TÍNH NĂNG MỚI: BÁO ĐỘNG CHO CON CHÁU & BẢNG TIN LỪA ĐẢO
// ==========================================================================
function setFamilyPhoneStatus(message, state) {
  if (!familyPhoneStatus) return;
  familyPhoneStatus.textContent = message;
  familyPhoneStatus.dataset.state = state || 'info';
}

function setEmergencyRecipientsStatus(message, state) {
  if (!emergencyRecipientsStatus) return;
  emergencyRecipientsStatus.textContent = message;
  emergencyRecipientsStatus.dataset.state = state || 'info';
}

function openDialog(dialog) {
  if (!dialog || dialog.open) return;
  if (typeof dialog.showModal === 'function') {
    dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
}

function closeDialog(dialog) {
  if (!dialog) return;
  if (typeof dialog.close === 'function') {
    dialog.close();
  } else {
    dialog.removeAttribute('open');
  }
}

function readFamilyContacts() {
  try {
    return FamilyContacts.load(localStorage);
  } catch (error) {
    console.error('Không thể đọc danh sách người thân:', error);
    return null;
  }
}

function renderFamilyContacts(contacts) {
  if (!familyContactList) return;
  while (familyContactList.firstChild) {
    familyContactList.removeChild(familyContactList.firstChild);
  }

  contacts.forEach((contact) => {
    const item = document.createElement('div');
    item.className = 'family-contact-item';
    item.setAttribute('role', 'listitem');

    const details = document.createElement('div');
    details.className = 'family-contact-details';
    const identity = document.createElement('strong');
    identity.textContent = contact.name || contact.phone;
    details.appendChild(identity);
    if (contact.name) {
      const phone = document.createElement('span');
      phone.textContent = contact.phone;
      details.appendChild(phone);
    }

    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'family-contact-remove';
    removeButton.textContent = 'XÓA';
    removeButton.setAttribute('aria-label', `Xóa ${contact.name || contact.phone}`);
    removeButton.addEventListener('click', () => {
      const current = readFamilyContacts();
      if (!current) {
        setFamilyPhoneStatus('Không đọc được danh sách. Vui lòng tải lại trang rồi thử lại.', 'error');
        return;
      }
      try {
        FamilyContacts.save(localStorage, current.filter((saved) => saved.phone !== contact.phone));
        updateFamilyPhoneUI();
        setFamilyPhoneStatus('Đã xóa người thân khỏi danh sách.', 'success');
      } catch (error) {
        console.error('Không thể xóa người thân:', error);
        setFamilyPhoneStatus('Không thể lưu thay đổi. Hãy kiểm tra dung lượng lưu trữ trên thiết bị.', 'error');
      }
    });

    item.append(details, removeButton);
    familyContactList.appendChild(item);
  });
}

function updateFamilyPhoneUI() {
  const contacts = readFamilyContacts();
  if (!contacts) {
    if (familyPhoneLabel) familyPhoneLabel.textContent = 'Quản lý người thân nhận báo động';
    return null;
  }
  if (familyPhoneLabel) {
    familyPhoneLabel.textContent = contacts.length
      ? `Đã cài ${contacts.length} người thân`
      : 'Cài người thân nhận báo động';
  }
  renderFamilyContacts(contacts);
  return contacts;
}

function showFamilyPhoneDialog(status, state) {
  const contacts = updateFamilyPhoneUI();
  setFamilyPhoneStatus(
    status || (contacts ? '' : 'Không thể đọc danh sách người thân đã lưu. Vui lòng tải lại trang.'),
    state || (contacts ? 'info' : 'error')
  );
  openDialog(familyPhoneDialog);
}

function saveFamilyContact(name, rawPhone) {
  const phone = FamilyContacts.normalizePhone(rawPhone);
  if (!phone) {
    setFamilyPhoneStatus('Vui lòng nhập số điện thoại hợp lệ, gồm 7–15 chữ số.', 'error');
    return false;
  }

  const current = readFamilyContacts();
  if (!current) {
    setFamilyPhoneStatus('Không đọc được danh sách người thân đã lưu. Vui lòng tải lại trang.', 'error');
    return false;
  }

  const existing = current.find((contact) => contact.phone === phone);
  const updated = FamilyContacts.mergeContacts(current, [{ name, phone }]);
  try {
    FamilyContacts.save(localStorage, updated);
  } catch (error) {
    console.error('Không thể lưu người thân:', error);
    setFamilyPhoneStatus('Không thể lưu danh sách. Hãy kiểm tra dung lượng lưu trữ trên thiết bị.', 'error');
    return false;
  }

  updateFamilyPhoneUI();
  if (familyNameInput) familyNameInput.value = '';
  if (familyPhoneInput) familyPhoneInput.value = '';
  setFamilyPhoneStatus(
    existing ? 'Số này đã có trong danh sách; thông tin tên đã được cập nhật nếu có.' : 'Đã thêm người thân vào danh sách.',
    'success'
  );
  return true;
}

function getContactPicker() {
  return navigator.contacts && typeof navigator.contacts.select === 'function'
    ? navigator.contacts
    : null;
}

function hasAndroidContactPicker() {
  return /LaChanAndroidApp\/1\.0/.test(navigator.userAgent);
}

async function importFamilyContactsFromDevice() {
  if (hasAndroidContactPicker()) {
    setFamilyPhoneStatus('Đang mở danh bạ Android. Hãy chọn một người thân để thêm.', 'info');
    window.location.href = 'lachan://contacts/pick';
    return;
  }

  const picker = getContactPicker();
  if (!picker) {
    setFamilyPhoneStatus('Trình duyệt này chưa hỗ trợ chọn danh bạ. Bạn có thể nhập tên và số thủ công.', 'error');
    return;
  }

  try {
    const selected = await picker.select(['name', 'tel'], { multiple: true });
    if (!selected.length) {
      setFamilyPhoneStatus('Bạn chưa chọn liên hệ nào.', 'info');
      return;
    }

    const additions = [];
    selected.forEach((entry) => {
      const names = Array.isArray(entry.name) ? entry.name : [entry.name];
      const name = typeof names[0] === 'string' ? names[0].trim() : '';
      const phones = Array.isArray(entry.tel) ? entry.tel : [];
      phones.forEach((value) => {
        const phone = FamilyContacts.normalizePhone(value);
        if (phone) additions.push({ name, phone });
      });
    });

    if (!additions.length) {
      setFamilyPhoneStatus('Liên hệ đã chọn không có số điện thoại hợp lệ.', 'error');
      return;
    }

    const current = readFamilyContacts();
    if (!current) {
      setFamilyPhoneStatus('Không đọc được danh sách người thân đã lưu. Vui lòng tải lại trang.', 'error');
      return;
    }
    const merged = FamilyContacts.mergeContacts(current, additions);
    const addedCount = merged.length - current.length;
    try {
      FamilyContacts.save(localStorage, merged);
    } catch (error) {
      console.error('Không thể lưu danh bạ người thân:', error);
      setFamilyPhoneStatus('Không thể lưu danh sách. Hãy kiểm tra dung lượng lưu trữ trên thiết bị.', 'error');
      return;
    }
    updateFamilyPhoneUI();
    setFamilyPhoneStatus(
      addedCount ? `Đã thêm ${addedCount} số điện thoại từ danh bạ.` : 'Các số điện thoại này đã có trong danh sách.',
      'success'
    );
  } catch (error) {
    if (error && error.name === 'AbortError') {
      setFamilyPhoneStatus('Bạn đã hủy chọn danh bạ.', 'info');
      return;
    }
    console.error('Không thể chọn người thân từ danh bạ:', error);
    setFamilyPhoneStatus('Không thể nhập danh bạ. Bạn vẫn có thể thêm tên và số điện thoại thủ công.', 'error');
  }
}

function renderEmergencyRecipients(contacts) {
  if (!emergencyRecipientList) return;
  while (emergencyRecipientList.firstChild) {
    emergencyRecipientList.removeChild(emergencyRecipientList.firstChild);
  }

  contacts.forEach((contact) => {
    const item = document.createElement('div');
    item.setAttribute('role', 'listitem');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'emergency-recipient-button';
    button.setAttribute('aria-label', `Mở tin nhắn báo động cho ${contact.name || contact.phone}, số ${contact.phone}`);

    const name = document.createElement('strong');
    name.textContent = contact.name || contact.phone;
    button.appendChild(name);
    if (contact.name) {
      const phone = document.createElement('span');
      phone.textContent = contact.phone;
      button.appendChild(phone);
    }

    button.addEventListener('click', () => {
      const messageText = (currentResultText || textInput.value || '').trim();
      const preview = messageText.length > 140 ? `${messageText.slice(0, 140)}...` : messageText;
      const smsBody = `[LÁ CHẮN NGƯỜI THÂN - BÁO ĐỘNG KHẨN]\nBố/Mẹ/Ông/Bà vừa nhận được tin nhắn NGUY HIỂM CAO:\n"${preview}"\nCon/Cháu hãy gọi lại kiểm tra giúp ngay nhé!`;
      const smsUrl = `sms:${contact.phone}?body=${encodeURIComponent(smsBody)}`;
      closeDialog(emergencyRecipientsDialog);
      window.location.href = smsUrl;
    });
    item.appendChild(button);
    emergencyRecipientList.appendChild(item);
  });
}

function initFamilyPhoneFeatures() {
  updateFamilyPhoneUI();

  const contactPicker = getContactPicker();
  const androidContactPicker = hasAndroidContactPicker();
  if (chooseFamilyContactsBtn) {
    chooseFamilyContactsBtn.hidden = !contactPicker && !androidContactPicker;
  }
  if (contactPickerHint) {
    contactPickerHint.textContent = androidContactPicker
      ? 'Android sẽ mở danh bạ để bạn chọn từng người. Ứng dụng chỉ nhận số của người được chọn, không đọc toàn bộ danh bạ.'
      : contactPicker
        ? 'Điện thoại chỉ chia sẻ những liên hệ bạn chọn; website không xin toàn bộ danh bạ.'
        : 'Trình duyệt này chưa hỗ trợ chọn danh bạ. Hãy nhập tên và số điện thoại thủ công.';
  }

  window.onNativeFamilyContactPicked = (name, phone) => saveFamilyContact(name, phone);
  window.onNativeFamilyContactCancelled = () => setFamilyPhoneStatus('Bạn đã hủy chọn danh bạ.', 'info');
  window.onNativeFamilyContactError = (message) => setFamilyPhoneStatus(message, 'error');

  if (openFamilyPhoneBtn) {
    openFamilyPhoneBtn.addEventListener('click', () => showFamilyPhoneDialog());
  }

  if (closeFamilyPhoneBtn) {
    closeFamilyPhoneBtn.addEventListener('click', () => closeDialog(familyPhoneDialog));
  }

  if (saveFamilyPhoneBtn) {
    saveFamilyPhoneBtn.addEventListener('click', () => {
      saveFamilyContact(familyNameInput ? familyNameInput.value.trim() : '', familyPhoneInput ? familyPhoneInput.value : '');
    });
  }

  if (chooseFamilyContactsBtn) {
    chooseFamilyContactsBtn.addEventListener('click', importFamilyContactsFromDevice);
  }

  if (emergencyFamilyBtn) {
    emergencyFamilyBtn.addEventListener('click', () => {
      const contacts = updateFamilyPhoneUI();
      if (!contacts) {
        showFamilyPhoneDialog('Không thể đọc danh sách người thân đã lưu. Vui lòng tải lại trang.', 'error');
        return;
      }
      if (!contacts.length) {
        showFamilyPhoneDialog('Hãy thêm ít nhất một người thân trước khi gửi báo động.', 'error');
        return;
      }
      renderEmergencyRecipients(contacts);
      setEmergencyRecipientsStatus('', 'info');
      openDialog(emergencyRecipientsDialog);
    });
  }

  if (closeEmergencyRecipientsBtn) {
    closeEmergencyRecipientsBtn.addEventListener('click', () => closeDialog(emergencyRecipientsDialog));
  }
}

async function loadScamTrends() {
  try {
    const res = await fetch('/api/trends');
    if (!res.ok) return;
    const data = await res.json();
    const grid = document.getElementById('scamTrendsGrid');
    if (!grid || !Array.isArray(data.trends) || data.trends.length === 0) return;

    const subtitle = document.querySelector('.scam-trends-subtitle');
    if (subtitle && data.source) {
      subtitle.textContent = `📊 ${data.source}:`;
    }

    grid.innerHTML = data.trends
      .map(
        (t, idx) => `
      <article class="trend-item">
        <div class="trend-tag ${t.tag.includes('NGUY HIỂM') || t.tag.includes('NHIỀU NHẤT') ? 'tag-urgent' : t.tag.includes('MỚI') || t.tag.includes('TOP') ? 'tag-warning' : 'tag-common'}">${escapeHtml(t.tag)}</div>
        <h3 class="trend-item-title">${idx + 1}. ${escapeHtml(t.title)}</h3>
        <p class="trend-item-summary">${escapeHtml(t.summary)}</p>
        <div class="trend-item-tip">💡 <strong>Cách xử lý:</strong> ${escapeHtml(t.advice)}</div>
      </article>`
      )
      .join('');
  } catch (err) {
    // Giữ nguyên nội dung tĩnh dự phòng
  }
}
