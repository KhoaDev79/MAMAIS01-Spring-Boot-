package com.mamais01.backend.model;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** Lỗi 2.3a: JSON địa chỉ phải dùng đúng tên "isDefault" như frontend đọc / gửi. */
class AddressJsonTest {

    private final ObjectMapper json = new ObjectMapper();

    @Test
    void traVe_coTruongIsDefault() throws Exception {
        Address a = new Address();
        a.setDefault(true);
        assertThat(json.readTree(json.writeValueAsString(a)).get("isDefault").asBoolean()).isTrue();
    }

    @Test
    void nhanVao_isDefaultDuocDoc() throws Exception {
        Address a = json.readValue("{\"street\":\"1 Lê Lợi\",\"isDefault\":true}", Address.class);
        assertThat(a.isDefault()).isTrue();
    }
}
