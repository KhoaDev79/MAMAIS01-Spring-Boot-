/**
 * Mở hộp trợ lý AI (chatbot) từ bất kỳ đâu: `openHelp()`, hoặc `openHelp('câu hỏi')` để điền sẵn câu hỏi vào ô nhập
 * (khách tự bấm gửi). Chatbot (gắn 1 lần ở SiteChrome) lắng nghe sự kiện này. Trang Trợ giúp: /help.
 */
export const OPEN_HELP = 'mm:open-help';
export const openHelp = (question) => window.dispatchEvent(new CustomEvent(OPEN_HELP, {
  detail: { question: typeof question === 'string' ? question : '' },
}));

/** Trang Messenger của shop (link nằm trong hộp Trợ giúp). */
export const MESSENGER_URL = 'https://www.facebook.com/minh.khoa.908020/';
