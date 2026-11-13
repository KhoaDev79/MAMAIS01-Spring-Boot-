package com.mamais01.backend.common.web;

/**
 * Chuẩn hóa tham số phân trang cho mọi API danh sách (A10).
 * - page &lt; 1 → 1; limit &lt; 1 → 1; limit &gt; {@value #MAX_LIMIT} → {@value #MAX_LIMIT}.
 * Tránh lỗi 500 khi gửi page=0 / limit âm, và tránh tải cả bảng một lần với limit rất lớn.
 */
public final class Pagination {

    public static final int MAX_LIMIT = 100;

    private Pagination() {
    }

    public static int page(int requested) {
        return Math.max(1, requested);
    }

    public static int limit(int requested) {
        return Math.min(MAX_LIMIT, Math.max(1, requested));
    }
}
