const assert = require('assert');
const {
  analyzeWithRuleEngine,
  applyGuardrails,
  ALERT_LEVELS,
  SCENARIOS
} = require('../services/guardrails');
const { analyzeWithGemini } = require('../services/geminiService');

const benignMessages = [
  'Vui lòng cập nhật ứng dụng trước ngày mai.',
  'Tôi vừa đến công an phường làm lại giấy tờ.',
  'Chúc mừng sinh nhật mẹ, tối nay cả nhà ăn cơm nhé.',
  'Ứng dụng Shopee hôm nay bảo trì.',
  'Tôi đang dùng dịch vụ ngân hàng Vietcombank để chuyển tiền cho con.',
  'Ngân hàng nhắc khách hàng không cung cấp mã OTP cho bất kỳ ai.'
];

function testBenignMessagesAreNotFlagged() {
  for (const text of benignMessages) {
    const result = applyGuardrails(analyzeWithRuleEngine(text), text);
    assert.strictEqual(result.alert_level, ALERT_LEVELS.UNCLEAR, text);
    assert.strictEqual(result.scenario, SCENARIOS.UNKNOWN, text);
  }
}

function testAuthorityImpersonationStillTriggers() {
  const text = 'Công an yêu cầu chuyển tiền để chứng minh trong sạch trong vụ án.';
  const result = applyGuardrails(analyzeWithRuleEngine(text), text);
  assert.strictEqual(result.alert_level, ALERT_LEVELS.HIGH);
  assert.strictEqual(result.scenario, SCENARIOS.AUTHORITY);
}

function apiResponse(body) {
  return {
    ok: true,
    status: 200,
    json: async () => body
  };
}

async function testUnsupportedGeminiAlarmUsesRules() {
  const originalFetch = global.fetch;
  const hallucinatedResult = {
    alert_level: ALERT_LEVELS.SUSPICIOUS,
    scenario: SCENARIOS.BANK,
    detected_signs: ['Tin nhắn giả danh ngân hàng.'],
    explanation: 'Tin nhắn có thể giả danh ngân hàng. Bạn nên kiểm tra lại qua kênh chính thức.',
    recommended_actions: [
      'Không bấm vào liên kết trong tin nhắn.',
      'Gọi số hotline chính thức của ngân hàng để hỏi lại.'
    ],
    safety_reminder: 'Không làm theo yêu cầu trong tin nhắn.'
  };
  global.fetch = async () => apiResponse({
    candidates: [{ content: { parts: [{ text: JSON.stringify(hallucinatedResult) }] } }]
  });

  try {
    const result = await analyzeWithGemini('Vui lòng cập nhật ứng dụng trước ngày mai.', 'test-api-key');
    assert.strictEqual(result.quality_fallback, true);
    assert.strictEqual(result.alert_level, ALERT_LEVELS.UNCLEAR);
    assert.strictEqual(result.scenario, SCENARIOS.UNKNOWN);
    assert.strictEqual(result.analyzed_by, 'rule_engine_guardrail');
  } finally {
    global.fetch = originalFetch;
  }
}

async function main() {
  testBenignMessagesAreNotFlagged();
  testAuthorityImpersonationStillTriggers();
  await testUnsupportedGeminiAlarmUsesRules();
  console.log('ĐẠT: Tin nhắn thường ngày không bị gán nhầm kịch bản và cảnh báo AI thiếu căn cứ được đối chiếu.');
}

main().catch((error) => {
  console.error('CHƯA ĐẠT:', error);
  process.exitCode = 1;
});
