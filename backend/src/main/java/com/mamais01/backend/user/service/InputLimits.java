package com.mamais01.backend.user.service;

import com.mamais01.backend.exception.ApiException;

/**
 * Độ dài tối đa của dữ liệu tài khoản, khớp với cột trong PostgreSQL (V1__create_core_schema.sql).
 * Dữ liệu quá dài bị từ chối bằng 400 kèm thông báo rõ ràng, thay vì để cơ sở dữ liệu báo lỗi 500.
 */
final class InputLimits {

    static final int NAME = 100;
    static final int EMAIL = 255;
    static final int PHONE = 20;
    static final int ADDRESS_PART = 100;   // họ tên người nhận, phường / xã, quận / huyện, tỉnh / thành
    static final int STREET = 255;
    static final int AVATAR = 2048;
    static final int MAX_ADDRESSES = 20;

    private InputLimits() {
    }

    /** Ném 400 nếu chuỗi dài hơn giới hạn; null được chấp nhận. */
    static String check(String value, int max, String fieldLabel) {
        if (value != null && value.length() > max) {
            throw ApiException.badRequest(fieldLabel + " quá dài (tối đa " + max + " ký tự)");
        }
        return value;
    }
}
