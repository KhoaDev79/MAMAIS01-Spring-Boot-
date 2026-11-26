/**
 * Lọc + sắp xếp danh sách sản phẩm ngay trên trình duyệt, cùng quy tắc với API /products của trang Shop
 * (ProductRepositoryCustomImpl): dùng cho trang khuyến mãi — đã có sẵn toàn bộ sản phẩm nên không cần gọi lại server.
 * filters: { gender, category, sizes, availability, discount (các mức % giảm): chuỗi cách nhau bởi dấu phẩy; sort, order }.
 */
import { calcDiscount } from '@/utils/formatCurrency';

const csv = (v) => (v ? String(v).split(',').filter(Boolean) : []);

export function filterProducts(list, filters = {}) {
  const genders = csv(filters.gender);
  const cats = csv(filters.category);
  const sizes = csv(filters.sizes);
  const avail = csv(filters.availability);
  const discounts = csv(filters.discount).map(Number);
  const inStockOnly = avail.includes('in-stock') && !avail.includes('out-of-stock');
  const outOnly = avail.includes('out-of-stock') && !avail.includes('in-stock');

  const out = list.filter((p) => {
    const variants = p.variants || [];
    // Sản phẩm "all" (cho mọi giới tính) luôn khớp khi lọc theo giới tính
    if (genders.length && !genders.includes(p.gender) && p.gender !== 'all') return false;
    if (cats.length && !cats.includes(p.category)) return false;
    if (discounts.length && !discounts.includes(calcDiscount(p.price, p.originalPrice))) return false;
    if (inStockOnly) {
      // Có lọc size: phải còn hàng ở CHÍNH size đó
      const ok = variants.some((v) => v.stock > 0 && (!sizes.length || sizes.includes(v.size)));
      if (!ok) return false;
    } else if (sizes.length && !variants.some((v) => sizes.includes(v.size))) return false;
    if (outOnly && variants.some((v) => v.stock > 0)) return false;
    return true;
  });

  const field = filters.sort || 'position';
  const dir = filters.order === 'desc' ? -1 : 1;
  if (field === 'position') return out; // giữ thứ tự admin xếp trong chương trình
  const key = (p) => {
    if (field === 'createdAt') return new Date(p.createdAt || 0).getTime();
    return Number(p[field]) || 0;
  };
  return out.sort((a, b) => (key(a) - key(b)) * dir);
}
