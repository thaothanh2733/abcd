const assert = require('node:assert/strict');
const {
  isExcludedBankingNotification,
  isSmsMessagePackage,
  isNotificationSummary,
  handleIncomingNotification
} = require('../public/notificationBridge');

// 1. Kiểm tra loại trừ thông báo từ app ngân hàng thật
{
  assert.equal(
    isExcludedBankingNotification('com.VCB', 'VCB Digibank'),
    true,
    'VCB package should be excluded'
  );
  assert.equal(
    isExcludedBankingNotification('com.vnpay.bidv', 'Bien dong so du'),
    true,
    'BIDV package should be excluded'
  );
  assert.equal(
    isExcludedBankingNotification('com.zing.zalo', 'BIDV SmartBanking'),
    true,
    'Bank sender title should be excluded even on other channels'
  );
  assert.equal(
    isExcludedBankingNotification('com.zing.zalo', 'Nguyen Van A'),
    false,
    'Ordinary message from Zalo should NOT be excluded'
  );
  assert.equal(
    isExcludedBankingNotification('com.google.android.apps.messaging', '0912345678'),
    false,
    'Ordinary SMS from phone number should NOT be excluded'
  );
  assert.equal(isSmsMessagePackage('com.google.android.apps.messaging'), true);
  assert.equal(isSmsMessagePackage('com.samsung.android.messaging'), true);
  assert.equal(isSmsMessagePackage('com.facebook.orca'), false);
  assert.equal(isSmsMessagePackage('com.zing.zalo'), false);
}

{
  assert.equal(isNotificationSummary('1 cuộc trò chuyện'), true);
  assert.equal(isNotificationSummary('2 conversations'), true);
  assert.equal(isNotificationSummary('Bắt đầu cuộc trò chuyện'), true);
  assert.equal(isNotificationSummary('Bạn có tin nhắn mới'), true);
  assert.equal(isNotificationSummary('Bạn có 2 tin nhắn mới'), true);
  assert.equal(isNotificationSummary('Bạn ơi, chuyển tiền giúp mình'), false);

  let inquiryCount = 0;
  global.window = {
    triggerNotificationInquiry: () => {
      inquiryCount += 1;
    }
  };
  const result = handleIncomingNotification({
    packageName: 'com.facebook.orca',
    title: 'Messenger',
    content: 'Bắt đầu cuộc trò chuyện'
  });
  assert.equal(result.status, 'IGNORED_SUMMARY');
  assert.equal(inquiryCount, 0, 'Conversation summaries must not enter the scam analyzer');

  const zaloResult = handleIncomingNotification({
    packageName: 'com.zing.zalo',
    title: 'Zalo',
    content: 'Bạn có tin nhắn mới'
  });
  assert.equal(zaloResult.status, 'IGNORED_SUMMARY');
  assert.equal(inquiryCount, 0, 'Generic Zalo notifications must not enter the scam analyzer');
}

// 2. Kiểm tra xử lý thông báo với cơ chế bảo vệ
{
  const bankNotification = {
    packageName: 'com.vietcombank.smartotp',
    title: 'Vietcombank',
    content: 'Ma OTP xac thuc cua ban la 123456'
  };
  const res = handleIncomingNotification(bankNotification);
  assert.equal(res.status, 'IGNORED_BANKING', 'Banking notifications must be safely ignored');
}

{
  let triggeredPayload = null;
  global.window = {
    triggerNotificationInquiry: (payload) => {
      triggeredPayload = payload;
    }
  };

  const scamNotification = {
    packageName: 'com.zing.zalo',
    title: 'Ban cu cap 3',
    content: 'Ban oi chuyen gap cho minh 5 trieu vao stk 1234 nay voi'
  };

  const res = handleIncomingNotification(scamNotification);
  assert.equal(res.status, 'INQUIRY_PROMPTED', 'Scam notification triggers user consent inquiry');
  assert.equal(triggeredPayload.sender, 'Ban cu cap 3');
  assert.equal(triggeredPayload.content, 'Ban oi chuyen gap cho minh 5 trieu vao stk 1234 nay voi');
  assert.equal(triggeredPayload.isSmsMessage, false);

  handleIncomingNotification({
    packageName: 'com.google.android.apps.messaging',
    title: '0912345678',
    content: 'Tai khoan se bi khoa, bam vao link nay de xac minh'
  });
  assert.equal(triggeredPayload.isSmsMessage, true);
}

console.log('ĐẠT: Notification Bridge loại trừ ngân hàng thật và kích hoạt hỏi ý kiến người cao tuổi chuẩn xác.');
