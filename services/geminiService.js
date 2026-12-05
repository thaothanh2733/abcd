/**
 * services/geminiService.js - Tích hợp mô hình AI Google Gemini thực tế
 * Dự án: LÁ CHẮN NGƯỜI THÂN - AI giúp nhận diện tin nhắn lừa đảo cho người cao tuổi
 */

const {
  applyGuardrails,
  maskSensitiveData,
  analyzeWithRuleEngine,
  SCENARIOS,
  ALERT_LEVELS
} = require('./guardrails');
const { buildOfflineFollowUpAnswer } = require('../public/followUpUtils');

const GEMINI_SYSTEM_PROMPT = `Bạn là chuyên gia an toàn thông tin hỗ trợ người dùng Việt Nam nhận diện tin nhắn lừa đảo trong dự án "LÁ CHẮN NGƯỜI THÂN".

Nhiệm vụ của bạn: Phân tích nội dung tin nhắn được cung cấp và đưa ra đánh giá chính xác, an toàn, dễ hiểu.
Khi giải thích hoặc hướng dẫn, luôn xưng hô với người dùng là "bạn". Không dùng "bác", "cô", "chú", "ông/bà" hoặc các cách xưng hô tương tự.
Chỉ kết luận đáng ngờ khi nội dung có dấu hiệu cụ thể. Không suy diễn lừa đảo chỉ vì tin nhắn nhắc đến ngân hàng, công an, tiền, quà tặng, ứng dụng hoặc tên nền tảng; các lời chúc sinh nhật, thông báo bảo trì/cập nhật ứng dụng và việc kể về giao dịch của chính người gửi thường không phải dấu hiệu lừa đảo. Không tự bịa tổ chức, liên kết, lời đe dọa hoặc yêu cầu mà tin nhắn không nêu.

BẮT BUỘC tuân theo các quy định nghiêm ngặt sau:

1. MỨC ĐỘ CẢNH BÁO (alert_level) - Chỉ được chọn đúng 1 trong 3 mức sau:
- "NGUY HIỂM CAO": Tin nhắn có nhiều dấu hiệu lừa đảo rõ rệt (giả mạo công an, ngân hàng, đòi OTP, chuyển tiền khẩn, dọa nạt, dụ dỗ nạp tiền, link giả mạo).
- "CÓ DẤU HIỆU ĐÁNG NGỜ": Tin nhắn có một hoặc nhiều dấu hiệu cần kiểm tra thêm (liên kết rút gọn, hối thúc, mượn tiền chưa xác thực, thông báo quà tặng chưa rõ).
- "CHƯA THẤY DẤU HIỆU RÕ": Chưa phát hiện dấu hiệu rõ ràng trong nội dung được cung cấp. (Lưu ý: Không được khẳng định tin nhắn an toàn 100%).

2. KỊCH BẢN NGHI NGỜ (scenario) - Chỉ được chọn đúng 1 trong 6 giá trị sau:
- "Giả danh ngân hàng"
- "Giả danh công an / cơ quan chức năng"
- "Trúng thưởng / nhận quà"
- "Người quen mượn tiền"
- "Việc làm hoặc đầu tư online"
- "Chưa xác định được kịch bản"

3. DẤU HIỆU PHÁT HIỆN (detected_signs): Mảng từ 1 đến 4 chuỗi mô tả các dấu hiệu nghi vấn cụ thể.

4. GIẢI THÍCH (explanation): Từ 2 đến 3 câu tiếng Việt ngắn gọn, từ ngữ giản dị, thân thiện, giải thích rõ vì sao tin nhắn đáng ngờ.

5. NHỮNG VIỆC NÊN LÀM (recommended_actions): Mảng gồm 2 đến 3 hành động cụ thể, thiết thực, dễ thực hiện (ví dụ: không bấm link, không cung cấp OTP, hỏi người thân).

6. LỜI NHẮC AN TOÀN (safety_reminder): Bắt buộc là: "Đừng vội làm theo yêu cầu trong tin nhắn. Nếu chưa chắc chắn, hãy hỏi người thân hoặc liên hệ trực tiếp với cơ quan, tổ chức qua kênh chính thức."

QUY TẮC BẢO VỆ:
- Nếu tin nhắn đòi hỏi OTP hoặc mật khẩu -> BẮT BUỘC là "NGUY HIỂM CAO".
- Nếu tin nhắn yêu cầu chuyển tiền gấp -> Tối thiểu là "CÓ DẤU HIỆU ĐÁNG NGỜ".
- KHÔNG BAO GIỜ tuyên bố tin nhắn an toàn tuyệt đối 100%.

BẮT BUỘC TRẢ VỀ DUY NHẤT ĐỊNH DẠNG JSON HỢP LỆ, KHÔNG KÈM THEO BẤT KỲ VĂN BẢN NÀO BÊN NGOÀI:
{
  "alert_level": "NGUY HIỂM CAO" | "CÓ DẤU HIỆU ĐÁNG NGỜ" | "CHƯA THẤY DẤU HIỆU RÕ",
  "scenario": "Giả danh ngân hàng" | "Giả danh công an / cơ quan chức năng" | "Trúng thưởng / nhận quà" | "Người quen mượn tiền" | "Việc làm hoặc đầu tư online" | "Chưa xác định được kịch bản",
  "detected_signs": ["dấu hiệu 1", "dấu hiệu 2"],
  "explanation": "Lời giải thích 2-3 câu ngắn gọn...",
  "recommended_actions": ["hành động 1", "hành động 2", "hành động 3"],
  "safety_reminder": "Đừng vội làm theo yêu cầu trong tin nhắn. Nếu chưa chắc chắn, hãy hỏi người thân hoặc liên hệ trực tiếp với cơ quan, tổ chức qua kênh chính thức."
}`;

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash-lite'
];

/**
 * Gọi API Google Gemini với danh sách model dự phòng, timeout và xử lý 404/429
 */
async function callGeminiModels(requestBody, apiKey) {
  let lastError = null;

  for (const modelName of GEMINI_MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      let response;
      try {
        response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
          signal: controller.signal
        });
      } finally {
        clearTimeout(timeoutId);
      }

      if (!response.ok) {
        const errorText = await response.text();
        const apiError = new Error(`Gemini API error (${response.status}) for ${modelName}: ${errorText}`);
        apiError.status = response.status;
        throw apiError;
      }

      const responseData = await response.json();
      const responseContent = responseData?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!responseContent) {
        throw new Error('Gemini trả về phản hồi rỗng.');
      }
      return { modelName, responseContent };
    } catch (err) {
      lastError = err;
      if (err.name === 'AbortError') {
        throw new Error('Thời gian phản hồi của dịch vụ AI quá lâu (Timeout 10s).');
      }
      if (err.status === 404 || err.status === 429) {
        continue;
      }
      break;
    }
  }

  throw lastError || new Error('Không thể kết nối đến dịch vụ AI.');
}

/**
 * Gọi API Google Gemini với xử lý lỗi, timeout và áp dụng lớp luật cứng bảo vệ
 */
async function analyzeWithGemini(rawText, apiKeyOverride = null, options = {}) {
  const apiKey = apiKeyOverride || process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey.trim() === '' || apiKey === 'YOUR_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }

  // 1. Che thông tin nhạy cảm trước khi gửi tới API bên thứ 3 (Bảo vệ quyền riêng tư)
  const maskedText = maskSensitiveData(rawText);
  const sourceGuidance = options.isSmsMessage === true
    ? 'Nguồn là tin nhắn SMS. Có thể hướng dẫn báo cáo tin nhắn SMS lừa đảo qua 156 khi phù hợp.'
    : 'Nguồn không phải SMS hoặc chưa rõ. Không đề cập tổng đài 156; nếu cần, khuyên người dùng trao đổi với con cháu hoặc người thân.';

  const requestBody = {
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `${GEMINI_SYSTEM_PROMPT}\n\nHƯỚNG DẪN THEO NGUỒN: ${sourceGuidance}\n\nNỘI DUNG TIN NHẮN CẦN PHÂN TÍCH:\n"""\n${maskedText}\n"""`
          }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json'
    }
  };

  const { modelName, responseContent } = await callGeminiModels(requestBody, apiKey);

  // Trích xuất JSON từ phản hồi
  let parsedJson;
  try {
    parsedJson = JSON.parse(responseContent);
  } catch (parseErr) {
    const jsonMatch = responseContent.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      parsedJson = JSON.parse(jsonMatch[0]);
    } else {
      throw new Error('Không thể phân tích định dạng JSON từ phản hồi của Gemini.');
    }
  }

  // Cross-check AI warnings against locally detectable evidence to prevent unsupported alarms.
  const safeResult = applyGuardrails(parsedJson, rawText);
  const ruleResult = applyGuardrails(analyzeWithRuleEngine(rawText), rawText);
  if (
    ruleResult.alert_level === ALERT_LEVELS.UNCLEAR &&
    (safeResult.alert_level !== ALERT_LEVELS.UNCLEAR || safeResult.scenario !== SCENARIOS.UNKNOWN)
  ) {
    ruleResult.analyzed_by = 'rule_engine_guardrail';
    ruleResult.model_used = modelName;
    ruleResult.quality_fallback = true;
    return ruleResult;
  }

  safeResult.analyzed_by = 'gemini_ai';
  safeResult.model_used = modelName;

  return safeResult;
}

const FOLLOW_UP_SYSTEM_PROMPT = `Bạn là "Trợ lý Lá Chắn" hỗ trợ giải đáp thắc mắc cho người lớn tuổi về tin nhắn nghi ngờ lừa đảo.
Quy tắc trả lời BẮT BUỘC:
1. Trả lời ngắn gọn từ 2 đến 4 câu tiếng Việt, dùng từ ngữ đời thường, ấm áp, dễ hiểu (để đọc thành tiếng cho người cao tuổi nghe rõ).
2. Xưng hô với người dùng là "bạn". Không dùng thuật ngữ kỹ thuật phức tạp.
3. Không bao giờ khẳng định một tin nhắn lạ là an toàn 100%, không bao giờ khuyên nhập mật khẩu hay mã OTP.
4. Nếu người dùng lỡ bấm link hoặc chuyển tiền, khuyên bình tĩnh nhờ con cháu/người thân hỗ trợ liên hệ ngân hàng qua kênh chính thức.
5. Chỉ khi ngữ cảnh xác nhận nguồn là SMS, mới được nhắc báo cáo tin nhắn qua 156. Với nguồn khác hoặc không rõ, không đề cập 156 và hướng người dùng tới con cháu/người thân.`;

/**
 * Hỏi thêm Trợ lý Lá Chắn dựa trên kết quả phân tích hiện tại
 */
async function askFollowUpWithGemini(question, context = {}, apiKeyOverride = null) {
  const apiKey = apiKeyOverride || process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'YOUR_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }

  const maskedQuestion = maskSensitiveData(String(question || '').trim());
  const maskedMessage = maskSensitiveData(String(context.messageText || '').trim().slice(0, 800));
  const alertLevel = String(context.alertLevel || 'CHƯA RÕ');
  const scenario = String(context.scenario || 'Chưa xác định');
  const explanation = String(context.explanation || '').slice(0, 400);
  const sourceGuidance = context.isSmsMessage === true
    ? 'Nguồn là SMS; chỉ khi phù hợp mới hướng dẫn báo cáo tin nhắn qua 156.'
    : 'Nguồn không phải SMS hoặc chưa rõ; tuyệt đối không đề cập 156, hãy hướng dẫn người dùng nhờ con cháu/người thân.';

  const prompt = `${FOLLOW_UP_SYSTEM_PROMPT}
HƯỚNG DẪN THEO NGUỒN: ${sourceGuidance}

NGỮ CẢNH TIN NHẮN VỪA KIỂM TRA:
- Mức cảnh báo: ${alertLevel}
- Kịch bản: ${scenario}
- Giải thích trước đó: ${explanation}
- Nội dung tin (đã che thông tin riêng tư): ${maskedMessage}

CÂU HỎI CỦA NGƯỜI DÙNG: "${maskedQuestion}"

Hãy trả lời trực tiếp bằng văn bản thuần (không markdown, không dấu sao), ngắn gọn, dễ nghe:`;

  const requestBody = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.2 }
  };

  const { modelName, responseContent } = await callGeminiModels(requestBody, apiKey);
  return {
    answer: responseContent.trim(),
    answered_by: 'gemini_ai',
    model_used: modelName
  };
}

module.exports = {
  analyzeWithGemini,
  askFollowUpWithGemini,
  buildOfflineFollowUpAnswer
};
