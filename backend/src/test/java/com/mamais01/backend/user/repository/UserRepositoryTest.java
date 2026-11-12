package com.mamais01.backend.user.repository;

import com.mamais01.backend.user.entity.UserAddressEntity;
import com.mamais01.backend.user.entity.UserEntity;
import com.mamais01.backend.user.entity.UserWishlistItem;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Repository module user trên PostgreSQL thật (Testcontainers), schema tạo bởi Flyway.
 * ddl-auto=validate nên test cũng xác nhận entity khớp chính xác với bảng.
 */
@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=validate")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Testcontainers
class UserRepositoryTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");

    /** Flyway dùng tài khoản của container test (không dùng tài khoản trong backend/.env). */
    @DynamicPropertySource
    static void flyway(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", POSTGRES::getUsername);
        registry.add("spring.flyway.password", POSTGRES::getPassword);
    }

    @Autowired UserJpaRepository users;
    @Autowired UserWishlistRepository wishlist;
    @Autowired EntityManager em;

    private static UserEntity user(String id, String name, String email) {
        UserEntity u = new UserEntity();
        u.setId(id);
        u.setName(name);
        u.setEmail(email);
        u.setPasswordHash("$2a$12$abcdefghijklmnopqrstuuJ0123456789012345678901234567890");
        return u;
    }

    private static UserAddressEntity address(String street, boolean isDefault) {
        UserAddressEntity a = new UserAddressEntity();
        a.setFullName("Nguyễn Văn A");
        a.setPhone("0901234567");
        a.setStreet(street);
        a.setWard("Phường Bến Nghé");
        a.setDistrict(null); // địa chỉ 2 cấp: không có quận / huyện
        a.setProvince("TP. Hồ Chí Minh");
        a.setDefault(isDefault);
        return a;
    }

    @Test
    void luuVaDocLai_giuDungDuLieuVaThuTuDiaChi() {
        UserEntity u = user("64b7f0c2a1b2c3d4e5f60001", "Khách A", "Khach.A@Mail.com");
        Instant oldCreatedAt = Instant.parse("2025-08-01T10:00:00Z");
        u.setCreatedAt(oldCreatedAt); // dữ liệu chuyển từ MongoDB giữ ngày tạo cũ
        u.replaceAddresses(List.of(address("1 Lê Lợi", true), address("2 Nguyễn Huệ", false)));
        users.saveAndFlush(u);
        em.clear();

        UserEntity loaded = users.findWithAddressesById(u.getId()).orElseThrow();
        assertThat(loaded.getEmail()).isEqualTo("Khach.A@Mail.com");
        assertThat(loaded.getRole()).isEqualTo("user");
        assertThat(loaded.isActive()).isTrue();
        assertThat(loaded.getCreatedAt()).isEqualTo(oldCreatedAt);
        assertThat(loaded.getAddresses()).extracting(UserAddressEntity::getStreet).containsExactly("1 Lê Lợi", "2 Nguyễn Huệ");
        assertThat(loaded.getAddresses().get(0).isDefault()).isTrue();
        assertThat(loaded.getAddresses().get(0).getDistrict()).isNull();
    }

    @Test
    void timEmail_khongPhanBietHoaThuong_vaChanTrung() {
        users.saveAndFlush(user("64b7f0c2a1b2c3d4e5f60002", "Khách B", "khach.b@mail.com"));
        assertThat(users.findByEmail("KHACH.B@MAIL.COM")).isPresent();
        assertThat(users.existsByEmail("Khach.B@Mail.Com")).isTrue();

        assertThatThrownBy(() -> users.saveAndFlush(user("64b7f0c2a1b2c3d4e5f60003", "Trùng", "KHACH.B@mail.com")))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void thayToanBoDiaChi_trongCungGiaoDich_khongLoiTrungViTri() {
        UserEntity u = user("64b7f0c2a1b2c3d4e5f60004", "Khách C", "c@mail.com");
        u.replaceAddresses(List.of(address("Cũ 1", true), address("Cũ 2", false)));
        users.saveAndFlush(u);

        UserEntity loaded = users.findWithAddressesById(u.getId()).orElseThrow();
        loaded.replaceAddresses(List.of(address("Mới 1", false), address("Mới 2", true), address("Mới 3", false)));
        users.saveAndFlush(loaded);
        em.clear();

        assertThat(users.findWithAddressesById(u.getId()).orElseThrow().getAddresses())
                .extracting(UserAddressEntity::getStreet).containsExactly("Mới 1", "Mới 2", "Mới 3");
    }

    @Test
    void khoaLacQuan_tangVersionKhiCapNhat() {
        UserEntity u = users.saveAndFlush(user("64b7f0c2a1b2c3d4e5f60005", "Khách D", "d@mail.com"));
        long v0 = u.getVersion();
        u.setPhone("0909999999");
        users.saveAndFlush(u);
        assertThat(u.getVersion()).isEqualTo(v0 + 1);
    }

    @Test
    void wishlist_themBoTheoThuTu() {
        String uid = "64b7f0c2a1b2c3d4e5f60006";
        users.saveAndFlush(user(uid, "Khách E", "e@mail.com"));
        for (String pid : List.of("p0000000000000000000000a", "p0000000000000000000000b", "p0000000000000000000000c")) {
            wishlist.saveAndFlush(new UserWishlistItem(uid, pid, wishlist.maxPosition(uid) + 1));
        }
        assertThat(wishlist.deleteItem(uid, "p0000000000000000000000b")).isEqualTo(1);
        assertThat(wishlist.findByUserIdOrderByPositionAsc(uid)).extracting(UserWishlistItem::getProductId)
                .containsExactly("p0000000000000000000000a", "p0000000000000000000000c");
        assertThat(wishlist.existsByUserIdAndProductId(uid, "p0000000000000000000000c")).isTrue();
    }

    @Test
    void timKiemTheoTenHoacEmail_coPhanTrang() {
        users.saveAndFlush(user("64b7f0c2a1b2c3d4e5f60007", "Trần Minh", "minh@mail.com"));
        users.saveAndFlush(user("64b7f0c2a1b2c3d4e5f60008", "Lê Lan", "lan_100%@mail.com"));
        assertThat(users.search("%minh%", PageRequest.of(0, 10)).getTotalElements()).isEqualTo(1);
        // ký tự đặc biệt đã escape thì được hiểu là chữ thường, không phải ký tự đại diện
        assertThat(users.search("%100\\%%", PageRequest.of(0, 10)).getContent())
                .extracting(UserEntity::getName).containsExactly("Lê Lan");
    }
}
