(function (root, factory) {
  const followUpUtils = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = followUpUtils;
  }
  root.FollowUpUtils = followUpUtils;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function buildOfflineFollowUpAnswer(question, context = {}) {
    const q = String(question || '').toLowerCase();
    const alertLevel = String(context.alertLevel || '');
    const isSmsMessage = context.isSmsMessage === true;

    if (q.includes('lỡ bấm') || q.includes('bấm vào link') || q.includes('nhấn vào') || q.includes('cài app') || q.includes('tải')) {
      return 'Bạn đừng quá hoảng nhé. Nếu mới chỉ bấm vào trang web mà chưa nhập mật khẩu hay mã OTP, bạn hãy đóng trang đó ngay, tắt mạng Wi-Fi/4G tạm thời và nhờ con cháu kiểm tra giúp điện thoại. Nếu đã lỡ nhập mật khẩu hoặc cài ứng dụng lạ, hãy gọi ngay cho ngân hàng để tạm khóa tài khoản và ra công an phường gần nhất trình báo.';
    }

    if (q.includes('chuyển tiền') || q.includes('lỡ chuyển') || q.includes('mất tiền') || q.includes('otp')) {
      return isSmsMessage
        ? 'Nếu chưa chuyển tiền hoặc chưa đọc mã OTP, bạn hãy dừng lại ngay và tuyệt đối không gửi thêm gì. Nếu đã lỡ chuyển tiền rồi, hãy nhờ con cháu hỗ trợ liên hệ ngân hàng qua kênh chính thức, chụp lại màn hình làm bằng chứng và báo tin nhắn SMS qua tổng đài 156 miễn phí.'
        : 'Nếu chưa chuyển tiền hoặc chưa đọc mã OTP, bạn hãy dừng lại ngay và tuyệt đối không gửi thêm gì. Nếu đã lỡ chuyển tiền rồi, hãy báo ngay cho con cháu để cùng liên hệ ngân hàng qua kênh chính thức, chụp lại màn hình tin nhắn làm bằng chứng.';
    }

    if (q.includes('thật hay giả') || q.includes('kiểm chứng') || q.includes('số này') || q.includes('gọi lại') || q.includes('xác minh')) {
      return isSmsMessage
        ? 'Bạn không nên gọi lại hay nhắn tin vào số vừa gửi tin lạ. Hãy hỏi con cháu cùng kiểm tra và chỉ liên hệ tổ chức qua kênh chính thức mà gia đình đã biết. Nếu là người thân mượn tiền, hãy gọi vào số cũ đã lưu hoặc hỏi một câu bí mật trong nhà.'
        : 'Bạn không nên gọi lại hay nhắn tin vào số vừa gửi tin lạ. Hãy nhờ con cháu cùng kiểm tra và gọi vào số điện thoại cũ đã lưu của người gửi để xác minh. Nếu là người thân mượn tiền, hãy hỏi một câu bí mật trong nhà.';
    }

    if (q.includes('công an') || q.includes('156') || q.includes('báo ai')) {
      return isSmsMessage
        ? 'Bạn có thể bấm nút "Báo động ngay cho con cháu" để người nhà hỗ trợ. Với tin nhắn SMS có dấu hiệu lừa đảo, bạn cũng có thể báo miễn phí qua tổng đài 156.'
        : 'Bạn có thể bấm nút "Báo động ngay cho con cháu" để người nhà cùng kiểm tra nội dung và hướng dẫn bạn bước tiếp theo.';
    }

    if (alertLevel === 'NGUY HIỂM CAO') {
      return 'Tin nhắn này đang ở mức NGUY HIỂM CAO, bạn tuyệt đối không bấm vào đường link, không cung cấp mã OTP và không chuyển tiền theo hướng dẫn trong tin. Tốt nhất bạn hãy bấm nút gửi kết quả cho con cháu hoặc gọi điện hỏi người thân ngay nhé.';
    }

    return 'Với mọi tin nhắn hoặc đường link lạ chưa rõ nguồn gốc, bạn cứ làm theo nguyên tắc "3 Chậm": chậm lại không vội tin, không bấm link lạ, và luôn gọi điện thoại cho con cháu xác minh trước khi làm theo bất kỳ yêu cầu nào.';
  }

  return { buildOfflineFollowUpAnswer };
});
