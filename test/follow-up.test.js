const assert = require('assert');
const http = require('http');

process.env.NODE_ENV = 'test';
process.env.GEMINI_API_KEY = 'YOUR_GEMINI_API_KEY';

const app = require('../server');
const { buildOfflineFollowUpAnswer } = require('../public/followUpUtils');

function requestJson(port, path, body) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const request = http.request({
      hostname: '127.0.0.1',
      port,
      path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, (response) => {
      let responseBody = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { responseBody += chunk; });
      response.on('end', () => {
        try {
          resolve({ status: response.statusCode, body: JSON.parse(responseBody) });
        } catch (error) {
          reject(error);
        }
      });
    });
    request.on('error', reject);
    request.end(payload);
  });
}

async function main() {
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const port = server.address().port;

    const invalidResponse = await requestJson(port, '/api/follow-up', { question: ' ' });
    assert.strictEqual(invalidResponse.status, 400);
    assert.strictEqual(invalidResponse.body.error, 'CAU_HOI_TRONG');

    const fallbackResponse = await requestJson(port, '/api/follow-up', {
      question: 'Lỡ bấm vào link rồi giờ sao?',
      context: null
    });
    assert.strictEqual(fallbackResponse.status, 200);
    assert.strictEqual(fallbackResponse.body.answered_by, 'rule_engine');
    assert.match(fallbackResponse.body.answer, /đóng trang đó ngay/i);

    const messengerAnswer = buildOfflineFollowUpAnswer('Báo ai đây?', { isSmsMessage: false });
    assert.match(messengerAnswer, /con cháu/i);
    assert.doesNotMatch(messengerAnswer, /156|tổng đài/i);

    const smsAnswer = buildOfflineFollowUpAnswer('Báo ai đây?', { isSmsMessage: true });
    assert.match(smsAnswer, /156/);

    console.log('ĐẠT: Endpoint follow-up kiểm tra đầu vào và trả lời dự phòng offline an toàn.');
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

main().catch((error) => {
  console.error('CHƯA ĐẠT:', error);
  process.exitCode = 1;
});
