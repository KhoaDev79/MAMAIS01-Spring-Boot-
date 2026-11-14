package com.mamais01.backend.inventory.service;

import java.util.Comparator;
import java.util.List;

/**
 * Thứ tự hiển thị size như cửa hàng thời trang: XS, S, M, L, XL, XXL..., size số tăng dần, size khác xếp sau theo chữ cái.
 * (Không sắp theo chữ cái thuần, vì sẽ ra L, M, S, XL.)
 */
final class SizeOrder {

    private static final List<String> LETTER_SIZES = List.of("XXXS", "XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "XXXL", "3XL", "4XL");

    static final Comparator<String> COMPARATOR = Comparator.comparingInt(SizeOrder::group)
            .thenComparingDouble(SizeOrder::rank)
            .thenComparing(Comparator.naturalOrder());

    private SizeOrder() {
    }

    private static int group(String size) {
        String s = normalize(size);
        if (LETTER_SIZES.contains(s)) return 0;
        if (s.matches("\\d+(\\.\\d+)?")) return 1;
        return 2;
    }

    private static double rank(String size) {
        String s = normalize(size);
        int i = LETTER_SIZES.indexOf(s);
        if (i >= 0) return i;
        if (s.matches("\\d+(\\.\\d+)?")) return Double.parseDouble(s);
        return 0;
    }

    private static String normalize(String size) {
        return size == null ? "" : size.trim().toUpperCase();
    }
}
