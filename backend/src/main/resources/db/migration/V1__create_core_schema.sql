-- =====================================================================================
-- MAMAIS01 - Schema PostgreSQL V1
-- PostgreSQL là nguồn dữ liệu gốc (source of truth) cho: người dùng, mã giảm giá,
-- tồn kho, đơn hàng, thanh toán. Nội dung sản phẩm vẫn nằm ở MongoDB (product_id là
-- chuỗi ObjectId 24 ký tự, không có khóa ngoại sang MongoDB).
--
-- Quy ước:
--   * id dạng varchar(24): giữ nguyên id ObjectId cũ từ MongoDB (JWT, link đơn, mã đơn 8 ký tự).
--   * Tiền: numeric(12,2). Thời gian: timestamptz (lưu UTC).
--   * Giá trị trạng thái kiểm soát bằng CHECK. Khóa lạc quan: cột version.
--   * created_at / updated_at do ứng dụng cập nhật.
-- KHÔNG sửa file này sau khi đã chạy; thay đổi cấu trúc thì tạo V2, V3...
-- =====================================================================================

-- ------------------------------------------------------------------ NGƯỜI DÙNG ----------
CREATE TABLE users (
    id                    varchar(24)  PRIMARY KEY,
    name                  varchar(100) NOT NULL,
    email                 varchar(255) NOT NULL,
    password_hash         varchar(100) NOT NULL,                 -- BCrypt
    role                  varchar(20)  NOT NULL DEFAULT 'user'  CHECK (role IN ('user', 'admin')),
    avatar                text         NOT NULL DEFAULT '',
    phone                 varchar(20)  NOT NULL DEFAULT '',
    is_active             boolean      NOT NULL DEFAULT true,
    google_id             varchar(64),
    auth_provider         varchar(20)  NOT NULL DEFAULT 'local' CHECK (auth_provider IN ('local', 'google')),
    reset_password_token  varchar(255),
    reset_password_expire timestamptz,
    created_at            timestamptz  NOT NULL DEFAULT now(),
    updated_at            timestamptz  NOT NULL DEFAULT now(),
    version               bigint       NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX ux_users_email_lower ON users (lower(email));      -- email không trùng, không phân biệt hoa thường
CREATE UNIQUE INDEX ux_users_google_id   ON users (google_id) WHERE google_id IS NOT NULL;
CREATE INDEX ix_users_created_at         ON users (created_at DESC);  -- danh sách khách hàng (admin)

CREATE TABLE user_addresses (
    id          bigint       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     varchar(24)  NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    position    int          NOT NULL,                              -- giữ thứ tự hiển thị như hiện tại
    full_name   varchar(100),
    phone       varchar(20),
    street      varchar(255),
    ward        varchar(100),
    district    varchar(100),                                       -- cho phép rỗng: địa chỉ mới 2 cấp hành chính
    province    varchar(100),
    is_default  boolean      NOT NULL DEFAULT false,
    CONSTRAINT ux_user_addresses_position UNIQUE (user_id, position)
);

CREATE TABLE user_wishlist (
    user_id     varchar(24)  NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    product_id  varchar(24)  NOT NULL,                              -- sản phẩm ở MongoDB
    position    int          NOT NULL,
    created_at  timestamptz  NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, product_id)
);

-- ------------------------------------------------------------------ MÃ GIẢM GIÁ ---------
CREATE TABLE coupons (
    id               varchar(24)   PRIMARY KEY,
    code             varchar(50)   NOT NULL,
    description      text          NOT NULL DEFAULT '',
    discount_type    varchar(10)   NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
    discount_value   numeric(12,2) NOT NULL CHECK (discount_value >= 0),
    min_order_value  numeric(12,2) NOT NULL DEFAULT 0 CHECK (min_order_value >= 0),
    max_discount     numeric(12,2) CHECK (max_discount IS NULL OR max_discount >= 0),
    max_uses         int           CHECK (max_uses IS NULL OR max_uses >= 0),        -- NULL = không giới hạn
    used_count       int           NOT NULL DEFAULT 0 CHECK (used_count >= 0),
    per_user_limit   int           CHECK (per_user_limit IS NULL OR per_user_limit > 0), -- chuẩn bị sẵn (mục C1), NULL = không giới hạn
    expires_at       timestamptz,
    is_active        boolean       NOT NULL DEFAULT true,
    created_at       timestamptz   NOT NULL DEFAULT now(),
    updated_at       timestamptz   NOT NULL DEFAULT now(),
    version          bigint        NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX ux_coupons_code_upper ON coupons (upper(code));   -- mã không trùng, không phân biệt hoa thường

-- ------------------------------------------------------------------ TỒN KHO -------------
CREATE TABLE product_variants (
    id          bigint       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id  varchar(24)  NOT NULL,                              -- sản phẩm ở MongoDB
    sku         varchar(64)  NOT NULL,
    size        varchar(10)  NOT NULL,
    color       varchar(50),                                        -- chuẩn bị sẵn: bán theo size + màu
    stock       int          NOT NULL DEFAULT 0 CHECK (stock >= 0), -- không bao giờ âm → không bán vượt kho
    created_at  timestamptz  NOT NULL DEFAULT now(),
    updated_at  timestamptz  NOT NULL DEFAULT now(),
    version     bigint       NOT NULL DEFAULT 0,
    CONSTRAINT ux_product_variants_sku UNIQUE (sku),
    CONSTRAINT ux_product_variants_option UNIQUE NULLS NOT DISTINCT (product_id, size, color)
);
CREATE INDEX ix_product_variants_product ON product_variants (product_id);

CREATE TABLE product_sales (
    product_id  varchar(24)  PRIMARY KEY,                           -- số lượng "đã bán" (bản sao đồng bộ sang MongoDB)
    sold        int          NOT NULL DEFAULT 0 CHECK (sold >= 0),
    updated_at  timestamptz  NOT NULL DEFAULT now()
);

-- Sổ biến động kho: mọi thay đổi tồn kho đều ghi 1 dòng, không sửa / xóa (đối soát, truy vết)
CREATE TABLE inventory_movements (
    id           bigint       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    variant_id   bigint       NOT NULL REFERENCES product_variants (id),
    product_id   varchar(24)  NOT NULL,
    size         varchar(10)  NOT NULL,
    delta        int          NOT NULL CHECK (delta <> 0),
    stock_after  int          NOT NULL CHECK (stock_after >= 0),
    reason       varchar(30)  NOT NULL CHECK (reason IN (
                     'MIGRATION', 'ORDER_PLACED', 'ORDER_CANCELLED', 'DELIVERY_FAILED',
                     'RETURN_RESTOCK', 'ADMIN_ADJUST', 'RECONCILIATION')),
    order_id     varchar(24),                                       -- không FK: sổ kho giữ nguyên kể cả khi đơn bị xóa
    actor        varchar(64)  NOT NULL,                             -- userId admin / 'customer' / 'system'
    note         text,
    created_at   timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_inventory_movements_variant ON inventory_movements (variant_id, created_at);
CREATE INDEX ix_inventory_movements_order   ON inventory_movements (order_id) WHERE order_id IS NOT NULL;

-- ------------------------------------------------------------------ ĐƠN HÀNG ------------
CREATE SEQUENCE order_number_seq START 1;                           -- mã đơn dễ đọc cho đơn mới (mục E7)

CREATE TABLE orders (
    id                varchar(24)   PRIMARY KEY,
    order_number      varchar(30),
    user_id           varchar(24)   REFERENCES users (id) ON DELETE SET NULL,   -- NULL: khách vãng lai
    is_guest          boolean       NOT NULL DEFAULT false,
    -- snapshot thông tin giao hàng tại thời điểm đặt
    ship_full_name    varchar(100),
    ship_email        varchar(255),
    ship_phone        varchar(20),
    ship_street       varchar(255),
    ship_ward         varchar(100),
    ship_district     varchar(100),                                 -- cho phép rỗng (địa chỉ 2 cấp)
    ship_province     varchar(100),
    ship_note         text,
    payment_method    varchar(20)   NOT NULL DEFAULT 'cod'
                      CHECK (payment_method IN ('cod', 'bank_transfer', 'momo')),
    payment_status    varchar(20)   NOT NULL DEFAULT 'pending'
                      CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
    order_status      varchar(20)   NOT NULL DEFAULT 'pending'
                      CHECK (order_status IN ('pending', 'confirmed', 'shipping', 'completed', 'cancelled')),
    coupon_code       varchar(50)   NOT NULL DEFAULT '',
    discount_amount   numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    items_price       numeric(12,2) NOT NULL CHECK (items_price >= 0),
    shipping_price    numeric(12,2) NOT NULL DEFAULT 0 CHECK (shipping_price >= 0),
    total_price       numeric(12,2) NOT NULL CHECK (total_price >= 0),
    cancelled_at      timestamptz,
    cancelled_reason  text,
    delivered_at      timestamptz,
    created_at        timestamptz   NOT NULL DEFAULT now(),
    updated_at        timestamptz   NOT NULL DEFAULT now(),
    version           bigint        NOT NULL DEFAULT 0,
    CONSTRAINT ux_orders_order_number UNIQUE (order_number)
);
CREATE INDEX ix_orders_user_created ON orders (user_id, created_at DESC);  -- "đơn của tôi"
CREATE INDEX ix_orders_status       ON orders (order_status);
CREATE INDEX ix_orders_created      ON orders (created_at);                -- báo cáo theo ngày
CREATE INDEX ix_orders_ship_phone   ON orders (ship_phone);                -- tra đơn, liên kết khách vãng lai
CREATE INDEX ix_orders_ship_email   ON orders (lower(ship_email));

CREATE TABLE order_items (
    id          bigint        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id    varchar(24)   NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    line_no     int           NOT NULL,
    product_id  varchar(24)   NOT NULL,                             -- không FK: giữ đơn kể cả khi sản phẩm bị xóa
    variant_id  bigint        REFERENCES product_variants (id) ON DELETE SET NULL,
    sku         varchar(64),
    -- snapshot tại thời điểm mua: báo cáo chỉ cần SQL, sửa / xóa sản phẩm không làm sai đơn cũ
    name        varchar(255)  NOT NULL,
    image       text,
    category    varchar(50),
    price       numeric(12,2) NOT NULL CHECK (price >= 0),
    size        varchar(10),
    color       varchar(50),
    color_name  varchar(50),
    qty         int           NOT NULL CHECK (qty > 0),
    CONSTRAINT ux_order_items_line UNIQUE (order_id, line_no)
);
CREATE INDEX ix_order_items_product  ON order_items (product_id);
CREATE INDEX ix_order_items_category ON order_items (category);

-- Lịch sử trạng thái đơn: ai đổi, lúc nào, từ gì sang gì (giải quyết khiếu nại, kiểm toán)
CREATE TABLE order_status_history (
    id                   bigint       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id             varchar(24)  NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    from_status          varchar(20),
    to_status            varchar(20)  NOT NULL,
    from_payment_status  varchar(20),
    to_payment_status    varchar(20),
    changed_by           varchar(64)  NOT NULL,                     -- userId / 'customer' / 'system'
    note                 text,
    changed_at           timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_order_status_history_order ON order_status_history (order_id, changed_at);

-- Lượt dùng mã giảm giá (thay cho mảng usedBy trong MongoDB)
CREATE TABLE coupon_usages (
    id           bigint       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    coupon_id    varchar(24)  NOT NULL REFERENCES coupons (id) ON DELETE CASCADE,
    user_id      varchar(24)  REFERENCES users (id) ON DELETE SET NULL,
    order_id     varchar(24)  REFERENCES orders (id) ON DELETE SET NULL,
    used_at      timestamptz  NOT NULL DEFAULT now(),
    released_at  timestamptz                                        -- chuẩn bị sẵn: hoàn lượt khi đơn bị hủy (mục E3)
);
CREATE INDEX ix_coupon_usages_coupon ON coupon_usages (coupon_id);
CREATE INDEX ix_coupon_usages_user   ON coupon_usages (user_id) WHERE user_id IS NOT NULL;

-- Thanh toán: tách khỏi đơn để sau này hỗ trợ VNPay / MoMo, thanh toán lại, hoàn tiền (mục E4).
-- orders.payment_status vẫn giữ để JSON API không đổi.
CREATE TABLE payments (
    id               bigint        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id         varchar(24)   NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    method           varchar(20)   NOT NULL CHECK (method IN ('cod', 'bank_transfer', 'momo')),
    amount           numeric(12,2) NOT NULL CHECK (amount >= 0),
    status           varchar(20)   NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'paid', 'failed', 'refunded', 'cancelled')),
    provider         varchar(30),
    provider_txn_id  varchar(100),
    paid_at          timestamptz,
    refunded_at      timestamptz,
    created_at       timestamptz   NOT NULL DEFAULT now(),
    updated_at       timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX ix_payments_order ON payments (order_id);
CREATE UNIQUE INDEX ux_payments_provider_txn ON payments (provider, provider_txn_id) WHERE provider_txn_id IS NOT NULL;

-- Chống tạo đơn trùng (mục A1): dự phòng khi Redis không dùng được
CREATE TABLE idempotency_keys (
    key         varchar(128)  PRIMARY KEY,
    order_id    varchar(24)   REFERENCES orders (id) ON DELETE CASCADE,
    created_at  timestamptz   NOT NULL DEFAULT now(),
    expires_at  timestamptz   NOT NULL
);
CREATE INDEX ix_idempotency_keys_expires ON idempotency_keys (expires_at);

-- ------------------------------------------------------------------ OUTBOX --------------
-- Transactional Outbox (mục B1): sự kiện ghi cùng giao dịch với dữ liệu nghiệp vụ, job nền xử lý sau
-- (đồng bộ bản sao MongoDB, gửi email, xóa cache). Không mất sự kiện kể cả khi server tắt ngay sau commit.
CREATE TABLE outbox_events (
    id              bigint       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    aggregate_type  varchar(30)  NOT NULL,                          -- ORDER / PRODUCT / COUPON ...
    aggregate_id    varchar(64)  NOT NULL,
    event_type      varchar(50)  NOT NULL,                          -- OrderPlaced / StockChanged ...
    payload         jsonb        NOT NULL,
    status          varchar(20)  NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('PENDING', 'PROCESSING', 'DONE', 'FAILED')),
    attempts        int          NOT NULL DEFAULT 0,
    last_error      text,
    available_at    timestamptz  NOT NULL DEFAULT now(),            -- thời điểm được xử lý (lùi lại khi thử lại)
    created_at      timestamptz  NOT NULL DEFAULT now(),
    processed_at    timestamptz
);
CREATE INDEX ix_outbox_events_pending ON outbox_events (available_at) WHERE status IN ('PENDING', 'FAILED');
