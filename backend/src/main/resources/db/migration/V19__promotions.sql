-- V19: chương trình khuyến mãi theo mùa / sự kiện (Black Friday, Outlet, Summer Sale...).
--   * CHỈ THÊM bảng / cột mới: không sửa, không xóa dữ liệu cũ. Giá gốc sản phẩm (MongoDB) KHÔNG bị đổi —
--     giá khuyến mãi được tính lúc đọc / lúc đặt hàng theo đồng hồ.
--   * state: trạng thái do admin đặt (DRAFT / PUBLISHED / PAUSED / ENDED). Trạng thái hiển thị (Scheduled / Active /
--     Ended...) được TÍNH từ state + starts_at / ends_at + giờ hiện tại → không phụ thuộc tác vụ định kỳ.
--   * Không xóa chương trình đã từng chạy (chỉ Kết thúc) để giữ lịch sử; order_items.promotion_id ghi món nào
--     được mua theo chương trình nào.
CREATE TABLE promotions (
    id             bigint        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug           varchar(80)   NOT NULL,
    name           varchar(80)   NOT NULL,
    type           varchar(20)   NOT NULL CHECK (type IN ('OUTLET', 'BLACK_FRIDAY', 'SEASONAL', 'FLASH', 'HOLIDAY', 'CUSTOM')),
    headline       varchar(120),
    description    varchar(500),
    marquee_text   varchar(160),
    banner_url     varchar(500),
    discount_type  varchar(10)   NOT NULL CHECK (discount_type IN ('PERCENT', 'FIXED', 'CUSTOM')),
    discount_value numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
    priority       int           NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 100),
    starts_at      timestamptz   NOT NULL,
    ends_at        timestamptz   NOT NULL,
    state          varchar(10)   NOT NULL DEFAULT 'DRAFT' CHECK (state IN ('DRAFT', 'PUBLISHED', 'PAUSED', 'ENDED')),
    ended_at       timestamptz,
    created_by     varchar(64),
    created_at     timestamptz   NOT NULL DEFAULT now(),
    updated_at     timestamptz   NOT NULL DEFAULT now(),
    version        bigint        NOT NULL DEFAULT 0,
    CONSTRAINT ck_promotions_window CHECK (ends_at > starts_at),
    CONSTRAINT ck_promotions_percent CHECK (discount_type <> 'PERCENT' OR (discount_value > 0 AND discount_value <= 90))
);
CREATE UNIQUE INDEX ux_promotions_slug ON promotions (lower(slug));
-- Chương trình còn có thể chạy (đọc mỗi lần làm mới bộ nhớ đệm giá)
CREATE INDEX ix_promotions_live ON promotions (ends_at) WHERE state IN ('PUBLISHED', 'PAUSED');

-- Sản phẩm thuộc chương trình. product_id là id MongoDB (không có khóa ngoại, như order_items).
-- custom_price: giá khuyến mãi đặt riêng cho sản phẩm (bắt buộc khi discount_type = CUSTOM, tùy chọn ở loại khác).
CREATE TABLE promotion_products (
    promotion_id  bigint        NOT NULL REFERENCES promotions (id) ON DELETE CASCADE,
    product_id    varchar(24)   NOT NULL,
    custom_price  numeric(12,2) CHECK (custom_price IS NULL OR custom_price > 0),
    PRIMARY KEY (promotion_id, product_id)
);
CREATE INDEX ix_promotion_products_product ON promotion_products (product_id);

-- Món trong đơn được mua theo chương trình nào (null = giá thường). Đơn cũ giữ nguyên (null).
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS promotion_id bigint REFERENCES promotions (id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS ix_order_items_promotion ON order_items (promotion_id) WHERE promotion_id IS NOT NULL;
