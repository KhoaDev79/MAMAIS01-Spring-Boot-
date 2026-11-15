package com.mamais01.backend.dto.auth;

import com.mamais01.backend.model.Address;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

/**
 * Request DTO for updating user profile (PUT /api/auth/me).
 */
@Data
public class UpdateProfileRequest {
    @Size(max = 100, message = "Họ tên quá dài (tối đa 100 ký tự)")
    private String name;
    @Size(max = 20, message = "Số điện thoại quá dài (tối đa 20 ký tự)")
    private String phone;
    @Size(max = 2048, message = "Ảnh đại diện quá dài (tối đa 2048 ký tự)")
    private String avatar;
    @Size(max = 20, message = "Tối đa 20 địa chỉ")
    private List<@jakarta.validation.Valid Address> addresses;

    /** Ngày sinh yyyy-MM-dd (9.1) — chỉ đặt được 1 lần. */
    private String birthDate;

    /** male | female | other | undisclosed (9.1). */
    private String gender;
}
