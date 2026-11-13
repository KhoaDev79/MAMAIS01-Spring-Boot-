package com.mamais01.backend.migration;

import com.mamais01.backend.user.dto.UserImportRecord;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.Date;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class UserDocumentMapperTest {

    private static final ObjectId ID = new ObjectId("64b7f0c2a1b2c3d4e5f60001");

    @Test
    void docDayDu_chuyenDungTungTruong() {
        Date created = Date.from(Instant.parse("2025-08-01T10:00:00.123Z"));
        Document d = new Document("_id", ID).append("name", "Khách A").append("email", "a@mail.com")
                .append("password", "$2a$12$hash").append("role", "admin").append("avatar", "https://img")
                .append("phone", "0901").append("isActive", false).append("googleId", "g-1").append("authProvider", "google")
                .append("addresses", List.of(new Document("fullName", "A").append("street", "1 Lê Lợi").append("district", " ")
                        .append("province", "HCM").append("isDefault", true)))
                .append("wishlist", List.of(new ObjectId("64b7f0c2a1b2c3d4e5f6aaaa"), "64b7f0c2a1b2c3d4e5f6bbbb",
                        new ObjectId("64b7f0c2a1b2c3d4e5f6aaaa")))
                .append("createdAt", created).append("updatedAt", created);

        UserImportRecord r = UserDocumentMapper.map(d);

        assertThat(r.id()).isEqualTo("64b7f0c2a1b2c3d4e5f60001");
        assertThat(r.role()).isEqualTo("admin");
        assertThat(r.active()).isFalse();
        assertThat(r.authProvider()).isEqualTo("google");
        assertThat(r.passwordHash()).isEqualTo("$2a$12$hash");
        assertThat(r.createdAt()).isEqualTo(created.toInstant());
        assertThat(r.addresses()).hasSize(1);
        assertThat(r.addresses().get(0).district()).as("quận/huyện rỗng → null").isNull();
        assertThat(r.addresses().get(0).isDefault()).isTrue();
        assertThat(r.wishlist()).as("bỏ trùng, giữ thứ tự").containsExactly("64b7f0c2a1b2c3d4e5f6aaaa", "64b7f0c2a1b2c3d4e5f6bbbb");
    }

    @Test
    void thieuTruong_dungMacDinhNhuUngDungCu() {
        Document d = new Document("_id", ID).append("email", "nguoi.moi@mail.com").append("password", "x");
        UserImportRecord r = UserDocumentMapper.map(d);
        assertThat(r.name()).isEqualTo("nguoi.moi");
        assertThat(r.role()).isEqualTo("user");
        assertThat(r.authProvider()).isEqualTo("local");
        assertThat(r.active()).isTrue();
        assertThat(r.avatar()).isEmpty();
        assertThat(r.phone()).isEmpty();
        assertThat(r.addresses()).isEmpty();
        assertThat(r.wishlist()).isEmpty();
        assertThat(r.createdAt()).isNotNull();
        assertThat(r.updatedAt()).isEqualTo(r.createdAt());
    }

    @Test
    void diaChiThieuMacDinh_diaChiDauTienThanhMacDinh() {
        Document d = new Document("_id", ID).append("email", "x@mail.com").append("password", "x")
                .append("addresses", List.of(new Document("street", "1").append("isDefault", false),
                        new Document("street", "2").append("isDefault", false)));
        assertThat(UserDocumentMapper.map(d).addresses()).extracting(UserImportRecord.Address::isDefault).containsExactly(true, false);
    }

    @Test
    void giaTriLa_khongDuocLotVao() {
        Document d = new Document("_id", ID).append("email", "x@mail.com").append("password", "x")
                .append("role", "superadmin").append("authProvider", "facebook");
        UserImportRecord r = UserDocumentMapper.map(d);
        assertThat(r.role()).isEqualTo("user");
        assertThat(r.authProvider()).isEqualTo("local");
    }

    @Test
    void thieuEmailHoacMatKhau_baoLoiRoRang() {
        assertThatThrownBy(() -> UserDocumentMapper.map(new Document("_id", ID).append("password", "x")))
                .hasMessageContaining("email");
        assertThatThrownBy(() -> UserDocumentMapper.map(new Document("_id", ID).append("email", "a@b.c")))
                .hasMessageContaining("mật khẩu");
    }
}
