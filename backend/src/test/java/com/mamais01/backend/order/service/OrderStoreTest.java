package com.mamais01.backend.order.service;

import com.mamais01.backend.common.outbox.OutboxService;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.OrderItem;
import com.mamais01.backend.model.ShippingInfo;
import com.mamais01.backend.model.Variant;
import com.mamais01.backend.order.entity.OrderStatus;
import com.mamais01.backend.order.entity.OrderStatusHistoryEntity;
import com.mamais01.backend.order.entity.PaymentStatus;
import com.mamais01.backend.order.repository.OrderStatusHistoryRepository;
import com.mamais01.backend.order.repository.PaymentRepository;
import com.mamais01.backend.exception.ApiException;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.jackson.JacksonAutoConfiguration;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Lưu đơn ở PostgreSQL thật (task 5.3): model cũ ↔ bảng (JSON giữ nguyên), mã đơn, ảnh chụp danh mục / SKU, lịch sử,
 * thanh toán, lọc / sắp xếp cho admin, thống kê, và khóa ngoại lượt dùng mã kiểm tra lúc commit (V5).
 */
@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=validate")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({OrderStore.class, OrderNumberGenerator.class, InventoryService.class, OutboxService.class, JacksonAutoConfiguration.class})
@Testcontainers
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class OrderStoreTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");

    @DynamicPropertySource
    static void flyway(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", POSTGRES::getUsername);
        registry.add("spring.flyway.password", POSTGRES::getPassword);
    }

    @Autowired OrderStore store;
    @Autowired InventoryService inventory;
    @Autowired OrderStatusHistoryRepository history;
    @Autowired PaymentRepository payments;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager txm;

    private TransactionTemplate tx() {
        return new TransactionTemplate(txm);
    }

    private static Order newOrder(String productId, String coupon, double total, String phone) {
        Order o = new Order();
        o.setId(new ObjectId().toHexString());
        o.setGuest(true);
        OrderItem i = new OrderItem();
        i.setProduct(productId);
        i.setName("Áo Thun Đen");
        i.setImage("https://img");
        i.setPrice(199000.5);
        i.setSize("m");
        i.setQty(2);
        o.setItems(new ArrayList<>(List.of(i)));
        ShippingInfo s = new ShippingInfo();
        s.setFullName("Nguyễn A");
        s.setPhone(phone);
        s.setStreet("1 Lê Lợi");
        s.setProvince("HCM");
        o.setShippingInfo(s);
        o.setPaymentMethod("cod");
        o.setCouponCode(coupon);
        o.setItemsPrice(398001.0);
        o.setShippingPrice(30000.0);
        o.setDiscountAmount(0.0);
        o.setTotalPrice(total);
        return o;
    }

    private Order create(Order o) {
        return tx().execute(st -> store.create(o, Map.of(o.getItems().get(0).getProduct(), "TEES"), "guest"));
    }

    @Test
    void taoDon_docLaiNhuModelCu_maDon_anhChupSku_lichSu_thanhToan() {
        String productId = new ObjectId().toHexString();
        Variant m = new Variant();
        m.setSize("M");
        m.setStock(5);
        inventory.syncVariantsFromAdmin(productId, List.of(m), "admin");

        Order created = create(newOrder(productId, "", 428001.0, "0901234567"));
        Order read = store.findById(created.getId()).orElseThrow();

        assertThat(read.getTotalPrice()).isEqualTo(428001.0);
        assertThat(read.getItems()).singleElement().satisfies(i -> {
            assertThat(i.getPrice()).isEqualTo(199000.5);
            assertThat(i.getSize()).isEqualTo("M");
            assertThat(i.getQty()).isEqualTo(2);
            assertThat(i.getColor()).isNull();
        });
        assertThat(read.getShippingInfo().getFullName()).isEqualTo("Nguyễn A");
        assertThat(read.getOrderStatus()).isEqualTo("pending");
        assertThat(read.getPaymentStatus()).isEqualTo("pending");
        assertThat(read.getCreatedAt()).isNotNull();
        assertThat(read.isGuest()).isTrue();

        Map<String, Object> row = jdbc.queryForMap("SELECT o.order_number, i.sku, i.variant_id, i.category FROM orders o "
                + "JOIN order_items i ON i.order_id = o.id WHERE o.id = ?", created.getId());
        assertThat((String) row.get("order_number")).matches("DH\\d{6}\\d{4,}");
        assertThat(row.get("sku")).isEqualTo(productId + "-M");
        assertThat(row.get("variant_id")).isNotNull();
        assertThat(row.get("category")).as("chụp danh mục lúc mua").isEqualTo("TEES");

        assertThat(history.findByOrderIdOrderByChangedAtAscIdAsc(created.getId())).singleElement().satisfies(h -> {
            assertThat(h.getFromStatus()).isNull();
            assertThat(h.getToStatus()).isEqualTo(OrderStatus.PENDING);
            assertThat(h.getChangedBy()).isEqualTo("guest");
        });
        assertThat(payments.findByOrderIdOrderByCreatedAtAsc(created.getId())).singleElement().satisfies(p -> {
            assertThat(p.getStatus()).isEqualTo(PaymentStatus.PENDING);
            assertThat(p.getAmount()).isEqualByComparingTo("428001");
        });
    }

    @Test
    void taoDonPhaiNamTrongGiaoDichCuaNguoiGoi() {
        assertThatThrownBy(() -> store.create(newOrder("p", "", 1, "0900000000"), Map.of(), "guest"))
                .as("không có giao dịch → không được lưu lẻ (phải chung giao dịch với lượt mã + trừ kho)")
                .isInstanceOf(org.springframework.transaction.IllegalTransactionStateException.class);
    }

    @Test
    void doiTrangThai_ghiLichSu_dongBoThanhToan_khongDoiThiKhongGhi() {
        Order o = create(newOrder(new ObjectId().toHexString(), "", 428001.0, "0901234568"));

        o.setOrderStatus("completed");
        o.setPaymentStatus("paid");
        o.setDeliveredAt(Instant.now());
        store.update(o, "admin", "Giao thành công");
        o.getShippingInfo().setNote("Gọi trước khi giao");
        Order after = store.update(o, "admin", "Sửa ghi chú");

        assertThat(after.getShippingInfo().getNote()).isEqualTo("Gọi trước khi giao");
        assertThat(after.getDeliveredAt()).isNotNull();
        List<OrderStatusHistoryEntity> h = history.findByOrderIdOrderByChangedAtAscIdAsc(o.getId());
        assertThat(h).as("sửa địa chỉ không đổi trạng thái → không thêm lịch sử").hasSize(2);
        assertThat(h.get(1).getFromStatus()).isEqualTo(OrderStatus.PENDING);
        assertThat(h.get(1).getToStatus()).isEqualTo(OrderStatus.COMPLETED);
        assertThat(h.get(1).getToPaymentStatus()).isEqualTo(PaymentStatus.PAID);
        assertThat(payments.findByOrderIdOrderByCreatedAtAsc(o.getId())).singleElement().satisfies(p -> {
            assertThat(p.getStatus()).isEqualTo(PaymentStatus.PAID);
            assertThat(p.getPaidAt()).isNotNull();
        });

        Order c = create(newOrder(new ObjectId().toHexString(), "", 1000.0, "0901234569"));
        c.setOrderStatus("cancelled");
        c.setCancelledAt(Instant.now());
        store.update(c, "u1", "Đổi ý");
        assertThat(payments.findByOrderIdOrderByCreatedAtAsc(c.getId())).singleElement()
                .satisfies(p -> assertThat(p.getStatus()).as("hủy khi chưa thu → thanh toán bị hủy").isEqualTo(PaymentStatus.CANCELLED));

        c.setOrderStatus("lost");
        assertThatThrownBy(() -> store.update(c, "admin", null)).isInstanceOf(ApiException.class).hasMessageContaining("không hợp lệ");
        c.setOrderStatus("cancelled");
        c.setPaymentStatus("cancelled");
        assertThatThrownBy(() -> store.update(c, "admin", null)).as("'cancelled' chỉ dùng cho lần thanh toán, không cho đơn")
                .isInstanceOf(ApiException.class);
    }

    @Test
    void adminLoc_timTheoMa_sapXepTruongLaVeMacDinh_thongKe() {
        String tag = "T" + System.nanoTime();
        Order a = create(newOrder(new ObjectId().toHexString(), tag + "A", 100.0, "0902000001"));
        Order b = create(newOrder(new ObjectId().toHexString(), "", 300.0, "0902000002"));
        b.setOrderStatus("cancelled");
        store.update(b, "admin", null);

        assertThat(store.search(null, null, tag.toLowerCase(), null, null, 1, 20).getContent())
                .extracting(Order::getId).containsExactly(a.getId());
        assertThat(store.search(null, null, "%", null, null, 1, 20).getContent()).as("ký tự đặc biệt không thành wildcard").isEmpty();
        assertThat(store.search("cancelled", null, null, "totalPrice", "asc", 1, 100).getContent())
                .allMatch(o -> o.getOrderStatus().equals("cancelled")).extracting(Order::getId).contains(b.getId());
        assertThat(store.search("khong-co", null, null, null, null, 1, 20)).isEmpty();
        assertThat(store.search(null, null, null, "password; drop", "desc", 1, 5).getContent())
                .as("trường sắp xếp lạ → ngày tạo mới nhất").first().extracting(Order::getId).isEqualTo(b.getId());

        assertThat(store.findByUser("khong-ton-tai", null, 1, 10)).isEmpty();
        assertThat(store.findByShipPhones(List.of("0902000001"))).extracting(Order::getId).containsExactly(a.getId());
        assertThat(store.countGroupedByStatus()).containsKeys("pending", "cancelled");
        long all = store.count();
        assertThat(store.countByStatus("pending") + store.countByStatus("cancelled")).isLessThanOrEqualTo(all);
        assertThat(store.countByStatus("la")).isZero();
        assertThat(store.sumTotalNotCancelled()).isEqualByComparingTo(
                jdbc.queryForObject("SELECT coalesce(sum(total_price),0) FROM orders WHERE order_status <> 'cancelled'", java.math.BigDecimal.class));
        assertThat(store.findCreatedAfter(Instant.now().minusSeconds(3600))).extracting(Order::getId).contains(a.getId(), b.getId());
    }

    @Test
    void khoaNgoaiLuotDungMa_kiemTraLucCommit() {
        String couponId = new ObjectId().toHexString();
        jdbc.update("INSERT INTO coupons (id, code, discount_type, discount_value) VALUES (?, ?, 'fixed', 1000)",
                couponId, "FK" + System.nanoTime());

        // Lượt mã ghi TRƯỚC, đơn lưu SAU trong cùng giao dịch (như lúc đặt hàng) → hợp lệ
        Order o = newOrder(new ObjectId().toHexString(), "", 1000.0, "0903000001");
        tx().executeWithoutResult(st -> {
            jdbc.update("INSERT INTO coupon_usages (coupon_id, order_id, guest_phone) VALUES (?, ?, '0903000001')", couponId, o.getId());
            store.create(o, Map.of(), "guest");
        });
        assertThat(jdbc.queryForObject("SELECT count(*) FROM coupon_usages WHERE order_id = ?", Long.class, o.getId())).isEqualTo(1);

        // Lượt mã trỏ tới đơn không tồn tại → bị chặn lúc commit
        String ghost = new ObjectId().toHexString();
        assertThatThrownBy(() -> tx().executeWithoutResult(st ->
                jdbc.update("INSERT INTO coupon_usages (coupon_id, order_id, guest_phone) VALUES (?, ?, '0903000002')", couponId, ghost)))
                .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM coupon_usages WHERE order_id = ?", Long.class, ghost)).isZero();
    }
}
