package com.mamais01.backend.order.repository;

import com.mamais01.backend.order.entity.IdempotencyKeyEntity;
import com.mamais01.backend.order.entity.OrderEntity;
import com.mamais01.backend.order.entity.OrderItemEntity;
import com.mamais01.backend.order.entity.OrderStatus;
import com.mamais01.backend.order.entity.OrderStatusHistoryEntity;
import com.mamais01.backend.order.entity.PaymentEntity;
import com.mamais01.backend.order.entity.PaymentMethod;
import com.mamais01.backend.order.entity.PaymentStatus;
import com.mamais01.backend.order.service.OrderNumberGenerator;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Bảng đơn hàng trên PostgreSQL thật: lưu đơn + món (ảnh chụp), mã đơn, ràng buộc tiền / trạng thái, khóa lạc quan, xóa dây chuyền. */
@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=validate")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(OrderNumberGenerator.class)
@Testcontainers
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class OrderRepositoryTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");

    @DynamicPropertySource
    static void flyway(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", POSTGRES::getUsername);
        registry.add("spring.flyway.password", POSTGRES::getPassword);
    }

    @Autowired OrderJpaRepository orders;
    @Autowired OrderStatusHistoryRepository history;
    @Autowired PaymentRepository payments;
    @Autowired IdempotencyKeyRepository keys;
    @Autowired OrderNumberGenerator numbers;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager txManager;

    private static OrderItemEntity item(String name, String price, int qty) {
        OrderItemEntity i = new OrderItemEntity();
        i.setProductId(new ObjectId().toHexString());
        i.setName(name);
        i.setPrice(new BigDecimal(price));
        i.setQty(qty);
        i.setSize("M");
        i.setCategory("TEES");
        i.setSku("SKU-" + name);
        return i;
    }

    private OrderEntity newOrder(String userId) {
        OrderEntity o = new OrderEntity();
        o.setId(new ObjectId().toHexString());
        o.setOrderNumber(numbers.next());
        o.setUserId(userId);
        o.setGuest(userId == null);
        o.setShipFullName("Nguyễn Văn A");
        o.setShipPhone("0901234567");
        o.setShipStreet("12 Nguyễn Huệ");
        o.setShipProvince("TP HCM");
        o.addItem(item("Áo 1", "199000.50", 2));
        o.addItem(item("Áo 2", "350000", 1));
        o.setItemsPrice(new BigDecimal("748001.00"));
        o.setShippingPrice(BigDecimal.ZERO);
        o.setDiscountAmount(new BigDecimal("50000"));
        o.setTotalPrice(new BigDecimal("698001.00"));
        return o;
    }

    private String user() {
        String id = new ObjectId().toHexString();
        jdbc.update("INSERT INTO users (id, name, email, password_hash) VALUES (?, 'Khách', ?, 'x')", id, id + "@mail.com");
        return id;
    }

    @Test
    void luuDonVaMon_docLaiDungThuTu_tienChinhXac_trangThaiChuThuong() {
        OrderEntity saved = orders.saveAndFlush(newOrder(null));

        OrderEntity loaded = new TransactionTemplate(txManager).execute(s -> {
            OrderEntity o = orders.findWithItemsById(saved.getId()).orElseThrow();
            o.getItems().size();
            return o;
        });
        assertThat(loaded.getItems()).extracting(OrderItemEntity::getLineNo).containsExactly(1, 2);
        assertThat(loaded.getItems()).extracting(OrderItemEntity::getName).containsExactly("Áo 1", "Áo 2");
        assertThat(loaded.getItems().get(0).getPrice()).isEqualByComparingTo("199000.50");
        assertThat(loaded.getItems().get(0).lineTotal()).as("199.000,50 × 2").isEqualByComparingTo("398001.00");
        assertThat(loaded.getTotalPrice()).isEqualByComparingTo("698001.00");
        assertThat(loaded.getOrderStatus()).isEqualTo(OrderStatus.PENDING);
        assertThat(loaded.isGuestOrder()).isTrue();

        Map<String, Object> raw = jdbc.queryForMap("SELECT order_status, payment_status, payment_method FROM orders WHERE id = ?", saved.getId());
        assertThat(raw).containsEntry("order_status", "pending").containsEntry("payment_status", "pending").containsEntry("payment_method", "cod");
    }

    @Test
    void maDon_dangDH_ngayVietNam_tangDan_khongTrung() {
        String a = numbers.next();
        String b = numbers.next();
        String today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")).format(DateTimeFormatter.ofPattern("yyMMdd"));
        assertThat(a).matches("DH" + today + "\\d{4,}");
        assertThat(Long.parseLong(b.substring(8))).isEqualTo(Long.parseLong(a.substring(8)) + 1);

        OrderEntity first = newOrder(null);
        first.setOrderNumber("DH2611140999");
        orders.saveAndFlush(first);
        OrderEntity dup = newOrder(null);
        dup.setOrderNumber("DH2611140999");
        assertThatThrownBy(() -> orders.saveAndFlush(dup)).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void rangBuocCSDL_tienAm_trangThaiLa_soLuong0_deuBiChan() {
        OrderEntity neg = newOrder(null);
        neg.setTotalPrice(new BigDecimal("-1"));
        assertThatThrownBy(() -> orders.saveAndFlush(neg)).isInstanceOf(DataIntegrityViolationException.class);

        OrderEntity zeroQty = newOrder(null);
        zeroQty.getItems().get(0).setQty(0);
        assertThatThrownBy(() -> orders.saveAndFlush(zeroQty)).isInstanceOf(DataIntegrityViolationException.class);

        String id = orders.saveAndFlush(newOrder(null)).getId();
        assertThatThrownBy(() -> jdbc.update("UPDATE orders SET order_status = 'lost' WHERE id = ?", id))
                .as("trạng thái ngoài danh sách bị CHECK chặn").isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void haiAdminCungDoiTrangThai_nguoiSauBiTuChoi() {
        String id = orders.saveAndFlush(newOrder(null)).getId();
        OrderEntity a = orders.findById(id).orElseThrow();
        OrderEntity b = orders.findById(id).orElseThrow();
        a.setOrderStatus(OrderStatus.CONFIRMED);
        orders.saveAndFlush(a);
        b.setOrderStatus(OrderStatus.CANCELLED);
        assertThatThrownBy(() -> orders.saveAndFlush(b)).isInstanceOf(ObjectOptimisticLockingFailureException.class);
        assertThat(orders.findById(id).orElseThrow().getOrderStatus()).isEqualTo(OrderStatus.CONFIRMED);
    }

    @Test
    void lichSuTrangThai_thanhToan_khoaChongTrung() {
        String id = orders.saveAndFlush(newOrder(null)).getId();
        history.saveAndFlush(new OrderStatusHistoryEntity(id, null, OrderStatus.PENDING, null, PaymentStatus.PENDING, "guest", "Đặt hàng"));
        history.saveAndFlush(new OrderStatusHistoryEntity(id, OrderStatus.PENDING, OrderStatus.CONFIRMED, null, null, "admin-1", null));
        assertThat(history.findByOrderIdOrderByChangedAtAscIdAsc(id)).extracting(OrderStatusHistoryEntity::getToStatus)
                .containsExactly(OrderStatus.PENDING, OrderStatus.CONFIRMED);

        PaymentEntity p = new PaymentEntity(id, PaymentMethod.COD, new BigDecimal("698001.00"));
        payments.saveAndFlush(p);
        assertThat(payments.findByOrderIdOrderByCreatedAtAsc(id)).singleElement()
                .satisfies(x -> assertThat(x.getStatus()).isEqualTo(PaymentStatus.PENDING));

        keys.saveAndFlush(withOrder(new IdempotencyKeyEntity("key-1", "u1", "h", Instant.now().plus(1, ChronoUnit.DAYS)), id));
        assertThatThrownBy(() -> keys.saveAndFlush(withOrder(new IdempotencyKeyEntity("key-1", "u1", "h", Instant.now()), id)))
                .as("cùng khóa không được ghi đè: luôn INSERT, trùng thì CSDL chặn").isInstanceOf(DataIntegrityViolationException.class);
        assertThat(keys.findById("key-1").orElseThrow().getOrderId()).isEqualTo(id);
        keys.saveAndFlush(withOrder(new IdempotencyKeyEntity("key-old", "u1", "h", Instant.now().minus(1, ChronoUnit.HOURS)), id));
        int removed = new TransactionTemplate(txManager).execute(s -> keys.deleteExpired(Instant.now()));
        assertThat(removed).isEqualTo(1);
        assertThat(keys.findById("key-1")).isPresent();
    }

    @Test
    void xoaTaiKhoan_donGiuLai_thanhKhachVangLai_xoaDon_xoaDayChuyen() {
        String userId = user();
        String id = orders.saveAndFlush(newOrder(userId)).getId();
        history.saveAndFlush(new OrderStatusHistoryEntity(id, null, OrderStatus.PENDING, null, null, userId, null));
        payments.saveAndFlush(new PaymentEntity(id, PaymentMethod.COD, BigDecimal.TEN));

        jdbc.update("DELETE FROM users WHERE id = ?", userId);
        assertThat(orders.findById(id).orElseThrow().getUserId()).as("đơn vẫn còn, bỏ liên kết tài khoản").isNull();

        jdbc.update("DELETE FROM orders WHERE id = ?", id);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM order_items WHERE order_id = ?", Integer.class, id)).isZero();
        assertThat(history.findByOrderIdOrderByChangedAtAscIdAsc(id)).isEmpty();
        assertThat(payments.findByOrderIdOrderByCreatedAtAsc(id)).isEmpty();
    }

    private static IdempotencyKeyEntity withOrder(IdempotencyKeyEntity k, String orderId) {
        k.setOrderId(orderId);
        return k;
    }
}
