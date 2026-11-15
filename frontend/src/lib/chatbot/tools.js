/**
 * Các công cụ (function calling) mà AI được phép dùng.
 *
 * Mỗi công cụ trả về:
 *  - result: dữ liệu GỌN gửi lại cho AI (càng gọn càng tiết kiệm quota)
 *  - products / orders: dữ liệu để hiển thị thẻ trong khung chat
 *  - contact: true nếu cần hiển thị thẻ liên hệ nhân viên
 *
 * AI chỉ ĐỌC dữ liệu. Mọi thao tác thay đổi (thêm giỏ, đặt hàng, hủy đơn)
 * đều do khách tự bấm nút trên giao diện.
 */
import { CATEGORIES } from '@/utils/constants';
import { SHOP_CONTACT } from './knowledge';
import { orderCode } from '@/utils/orderCode';

const CATEGORY_VALUES = CATEGORIES.map((c) => c.value).join(', ');

export const TOOL_DECLARATIONS = [
  {
    name: 'searchProducts',
    description: 'Tìm sản phẩm của shop theo từ khóa, danh mục, size, giới tính, khoảng giá, tình trạng kho. Trả về giá và số lượng còn theo từng size.',
    parameters: {
      type: 'OBJECT',
      properties: {
        search: { type: 'STRING', description: "Từ khóa trong tên sản phẩm, thường là tiếng Anh (ví dụ: 'tee', 'hoodie', 'jean')." },
        category: { type: 'STRING', description: `Danh mục, một hoặc nhiều giá trị cách nhau dấu phẩy: ${CATEGORY_VALUES}.` },
        sizes: { type: 'STRING', description: "Size cần có, ví dụ 'M' hoặc 'S,M'." },
        gender: { type: 'STRING', description: "'nam', 'nu' hoặc 'unisex'." },
        minPrice: { type: 'NUMBER', description: 'Giá thấp nhất (VNĐ).' },
        maxPrice: { type: 'NUMBER', description: 'Giá cao nhất (VNĐ).' },
        availability: { type: 'STRING', description: "'in-stock' (còn hàng) hoặc 'out-of-stock'." },
        sort: {
          type: 'STRING',
          description: "Sắp xếp: 'sold-desc' (bán chạy), 'createdAt-desc' (mới nhất), 'price-asc' (giá tăng), 'price-desc' (giá giảm), 'rating-desc' (đánh giá cao).",
        },
      },
    },
  },
  {
    name: 'getProductDetails',
    description: 'Lấy chi tiết 1 sản phẩm: mô tả, tình trạng, tồn kho theo size và BẢNG SIZE (số đo cm). Dùng khi khách hỏi kỹ về 1 sản phẩm hoặc cần tư vấn size.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slug: { type: 'STRING', description: 'Slug của sản phẩm (lấy từ url "/products/<slug>" trong kết quả searchProducts).' },
      },
      required: ['slug'],
    },
  },
  {
    name: 'checkCoupon',
    description: 'Kiểm tra mã giảm giá có hợp lệ không và giảm được bao nhiêu với giỏ hàng hiện tại của khách.',
    parameters: {
      type: 'OBJECT',
      properties: { code: { type: 'STRING', description: 'Mã giảm giá khách cung cấp.' } },
      required: ['code'],
    },
  },
  {
    name: 'getMyOrders',
    description: 'Lấy các đơn hàng gần đây của khách ĐÃ ĐĂNG NHẬP.',
    parameters: {
      type: 'OBJECT',
      properties: {
        status: { type: 'STRING', description: "Lọc trạng thái: 'pending', 'confirmed', 'shipping', 'completed', 'cancelled'." },
      },
    },
  },
  {
    name: 'trackOrder',
    description: 'Tra cứu 1 đơn hàng cho khách CHƯA đăng nhập, cần mã đơn (dạng DH2611150107; đơn cũ là 8 ký tự như ABCD1234) VÀ số điện thoại đặt hàng. Phải hỏi khách đủ 2 thông tin trước khi gọi.',
    parameters: {
      type: 'OBJECT',
      properties: {
        code: { type: 'STRING', description: 'Mã đơn hàng DH… (hoặc 8 ký tự với đơn cũ).' },
        phone: { type: 'STRING', description: 'Số điện thoại dùng khi đặt hàng.' },
      },
      required: ['code', 'phone'],
    },
  },
  {
    name: 'contactSupport',
    description: 'Hiển thị cách liên hệ nhân viên thật (Messenger, hotline, email). Dùng khi khách muốn gặp người thật, khiếu nại, đổi trả, hủy đơn, hoặc bạn không giải quyết được.',
    parameters: {
      type: 'OBJECT',
      properties: { reason: { type: 'STRING', description: 'Lý do ngắn gọn.' } },
    },
  },
];

// ---------- Helpers ----------

async function callBackend(ctx, path, { method = 'GET', body, auth = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth && ctx.token) headers.Authorization = `Bearer ${ctx.token}`;
  try {
    const resp = await fetch(`${ctx.backendUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
    });
    const json = await resp.json().catch(() => ({}));
    return { ok: resp.ok, status: resp.status, json };
  } catch {
    return { ok: false, status: 0, json: { message: 'Không thể kết nối đến hệ thống của shop.' } };
  }
}

function stockOf(product) {
  return (product.variants || []).map((v) => ({ size: v.size, stock: v.stock || 0 }));
}

function toProductCard(p) {
  return {
    id: p._id || p.id,
    slug: p.slug,
    name: p.name,
    price: p.price,
    originalPrice: p.originalPrice,
    image: p.images?.[0] || '',
    condition: p.condition || '',
    sizes: stockOf(p),
  };
}

function productForModel(p) {
  const sizes = stockOf(p);
  return {
    name: p.name,
    price: p.price,
    originalPrice: p.originalPrice || undefined,
    category: p.category,
    gender: p.gender,
    condition: p.condition || undefined,
    inStock: sizes.some((s) => s.stock > 0),
    stockBySize: Object.fromEntries(sizes.map((s) => [s.size, s.stock])),
    url: `/products/${p.slug}`,
  };
}

// Mã hiển thị: backend trả sẵn `code` (DH…) khi tra cứu; danh sách đơn có `orderNumber`
const codeOf = (o) => o.code || orderCode(o);

function orderForModel(o) {
  return {
    code: codeOf(o),
    status: o.orderStatus,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    createdAt: o.createdAt,
    items: (o.items || []).map((i) => `${i.name} (size ${i.size}) x${i.qty}`),
    shippingPrice: o.shippingPrice,
    discountAmount: o.discountAmount,
    totalPrice: o.totalPrice,
  };
}

function toOrderCard(o, source) {
  const id = o.id || o._id;
  return {
    id,
    code: codeOf(o),
    status: o.orderStatus,
    totalPrice: o.totalPrice,
    createdAt: o.createdAt,
    itemCount: (o.items || []).reduce((sum, i) => sum + (i.qty || 0), 0),
    firstItem: o.items?.[0]?.name || '',
    // Trang chi tiết đơn yêu cầu đăng nhập, chỉ có link khi lấy từ tài khoản
    href: source === 'account' ? `/account/orders/${id}` : null,
  };
}

// ---------- Executors ----------

const executors = {
  async searchProducts(args, ctx) {
    const params = new URLSearchParams({ limit: '6' });
    for (const key of ['search', 'category', 'sizes', 'gender', 'availability', 'minPrice', 'maxPrice']) {
      if (args[key] !== undefined && args[key] !== '') params.set(key, String(args[key]));
    }
    if (args.sort?.includes('-')) {
      const [sort, order] = args.sort.split('-');
      params.set('sort', sort);
      params.set('order', order);
    }
    const { ok, json } = await callBackend(ctx, `/products?${params}`);
    if (!ok) return { result: { error: 'Không lấy được danh sách sản phẩm.' } };
    const products = json.products || [];
    if (!products.length) return { result: { message: 'Không tìm thấy sản phẩm phù hợp.' } };
    return {
      result: { products: products.map(productForModel) },
      products: products.map(toProductCard),
    };
  },

  async getProductDetails(args, ctx) {
    if (!args.slug) return { result: { error: 'Thiếu slug sản phẩm.' } };
    const slug = String(args.slug).replace(/^\/?products\//, '');
    const { ok, json } = await callBackend(ctx, `/products/slug/${encodeURIComponent(slug)}`);
    const p = json.product || json;
    if (!ok || !p?.name) return { result: { error: 'Không tìm thấy sản phẩm.' } };
    return {
      result: {
        ...productForModel(p),
        description: (p.description || '').slice(0, 500) || undefined,
        rating: p.numReviews ? `${p.rating}/5 (${p.numReviews} đánh giá)` : undefined,
        sizeGuideCm: (p.sizeGuide || []).length
          ? p.sizeGuide.map((s) => ({ size: s.size, width: s.width, length: s.length, sleeveLength: s.sleeveLength }))
          : 'Sản phẩm chưa có bảng size.',
      },
      products: [toProductCard(p)],
    };
  },

  async checkCoupon(args, ctx) {
    const orderTotal = ctx.cart?.subtotal || 0;
    const { ok, json } = await callBackend(ctx, '/coupons/validate', {
      method: 'POST',
      body: { code: String(args.code || '').trim().toUpperCase(), orderTotal },
    });
    if (!ok) return { result: { valid: false, reason: json.message || 'Mã không hợp lệ.' } };
    return {
      result: {
        valid: true,
        code: json.coupon?.code,
        description: json.coupon?.description,
        discountType: json.coupon?.discountType,
        discountValue: json.coupon?.discountValue,
        discountForCurrentCart: json.discountAmount,
        cartSubtotal: orderTotal,
        note: 'Khách nhập mã ở bước thanh toán (/checkout) để áp dụng.',
      },
    };
  },

  async getMyOrders(args, ctx) {
    if (!ctx.token) {
      return {
        result: {
          error: 'NOT_LOGGED_IN',
          message: 'Khách chưa đăng nhập. Mời khách đăng nhập, hoặc cung cấp mã đơn + số điện thoại để tra cứu.',
        },
      };
    }
    const params = new URLSearchParams({ limit: '5' });
    if (args.status) params.set('status', args.status);
    const { ok, status, json } = await callBackend(ctx, `/orders/my?${params}`, { auth: true });
    if (status === 401 || status === 403) {
      return { result: { error: 'SESSION_EXPIRED', message: 'Phiên đăng nhập đã hết hạn, mời khách đăng nhập lại.' } };
    }
    if (!ok) return { result: { error: 'Không lấy được danh sách đơn hàng.' } };
    const orders = json.orders || [];
    if (!orders.length) return { result: { message: 'Khách chưa có đơn hàng nào phù hợp.' } };
    return {
      result: { orders: orders.map(orderForModel) },
      orders: orders.map((o) => toOrderCard(o, 'account')),
    };
  },

  async trackOrder(args, ctx) {
    const { ok, json } = await callBackend(ctx, '/orders/track', {
      method: 'POST',
      body: { code: args.code, phone: args.phone },
    });
    if (!ok) return { result: { found: false, reason: json.message || 'Không tìm thấy đơn hàng.' } };
    return {
      result: { found: true, order: { ...orderForModel(json.order), province: json.order.province } },
      orders: [toOrderCard(json.order, 'guest')],
    };
  },

  async contactSupport() {
    return {
      result: { shown: true, channels: SHOP_CONTACT, note: 'Thẻ liên hệ đã hiển thị cho khách.' },
      contact: true,
    };
  },
};

export async function runTool(name, args, ctx) {
  const executor = executors[name];
  if (!executor) return { result: { error: `Không hỗ trợ công cụ ${name}.` } };
  try {
    return await executor(args || {}, ctx);
  } catch (err) {
    console.error(`Chatbot tool ${name} lỗi:`, err);
    return { result: { error: 'Có lỗi khi xử lý yêu cầu.' } };
  }
}
