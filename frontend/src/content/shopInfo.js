import { STORE_ADDRESS } from '@/components/ui/StoreMap';

/** Thông tin cửa hàng in trên hóa đơn bán hàng. */
export const SHOP_INFO = {
  name: 'MAMAÉ Atelier',
  phone: '+84 387 466 222',
  email: 'contact@mamae.com',
  address: STORE_ADDRESS.replace('TP. Hồ Chí Minh', 'TP.HCM'), // viết gọn để địa chỉ in 1 dòng trên giấy 80 mm
};
