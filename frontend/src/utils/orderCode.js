/** Mã đơn hiển thị thống nhất (khách, admin, email, chatbot): `DH…`; đơn cũ chưa có thì `#` + 8 ký tự cuối của id. */
export const orderCode = (order) => order?.orderNumber || `#${String(order?._id || order?.id || '').slice(-8).toUpperCase()}`;
