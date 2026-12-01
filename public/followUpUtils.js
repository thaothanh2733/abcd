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

    if (q.includes('lỡ bấm') || q.includes('bấm vào link') || q.includes('nhấn vào') || q.includes('cài app') || q.includes('tải')) {
      return 'Bạn đừng quá hoảng nhé. Nếu mới chỉ bấm vào trang web mà chưa nhập mật khẩu hay mã OTP, bạn hãy đóng trang đó ngay, tắt mạng Wi-Fi/4G tạm thời và nhờ con cháu kiểm tra giúp điện thoại. Nếu đã lỡ nhập mật khẩu hoặc cài ứng dụng lạ, hãy gọi ngay cho ngân hàng để tạm khóa tài khoản và ra công an phường gần nhất trình báo.';
    }

    if (q.includes('chuyển tiền') || q.includes('lỡ chuyển') || q.includes('mất tiền') || q.includes('otp')) {
      return 'Nếu chưa chuyển tiền hoặc chưa đọc mã OTP, bạn hãy dừng lại ngay và tuyệt đối không gửi thêm gì. Nếu đã lỡ chuyển tiền rồi, bạn hãy gọi ngay số đường dây nóng của ngân hàng để báo khóa tài khoản, chụp lại màn hình tin nhắn làm bằng chứng và báo công an gần nhất hoặc gọi tổng đài 156 miễn phí.';
    }

    if (q.includes('thật hay giả') || q.includes('kiểm chứng') || q.includes('số này') || q.includes('gọi lại') || q.includes('xác minh')) {
      return 'Bạn không nên gọi lại hay nhắn tin vào số vừa gửi tin lạ. Để biết thật hay giả, bạn hãy tự tìm số tổng đài chính thức in trên thẻ ngân hàng hoặc gọi vào số điện thoại cũ mà bạn đã lưu của con cháu để hỏi trực tiếp. Nếu là người thân gọi video mượn tiền, hãy hỏi lại một câu hỏi bí mật mà chỉ người trong nhà mới biết.';
    }

    if (q.includes('công an') || q.includes('156') || q.includes('báo ai')) {
      return 'Bạn có thể bấm nút "Báo động ngay cho con cháu" ngay bên trên để người nhà hỗ trợ kiểm tra. Ngoài ra, bạn có thể gọi miễn phí tới tổng đài 156 để báo cáo tin nhắn, cuộc gọi có dấu hiệu lừa đảo hoặc đến trực tiếp công an xã, phường gần nhất.';
    }

    if (alertLevel === 'NGUY HIỂM CAO') {
      return 'Tin nhắn này đang ở mức NGUY HIỂM CAO, bạn tuyệt đối không bấm vào đường link, không cung cấp mã OTP và không chuyển tiền theo hướng dẫn trong tin. Tốt nhất bạn hãy bấm nút gửi kết quả cho con cháu hoặc gọi điện hỏi người thân ngay nhé.';
    }

    return 'Với mọi tin nhắn hoặc đường link lạ chưa rõ nguồn gốc, bạn cứ làm theo nguyên tắc "3 Chậm": chậm lại không vội tin, không bấm link lạ, và luôn gọi điện thoại cho con cháu xác minh trước khi làm theo bất kỳ yêu cầu nào.';
  }

  return { buildOfflineFollowUpAnswer };
});
