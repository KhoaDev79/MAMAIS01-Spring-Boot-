package com.mamais01.backend.promotion.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Dữ liệu admin gửi khi tạo / sửa chương trình. Trạng thái và giá khuyến mãi KHÔNG nhận từ đây (server tự tính).
 *
 * @param version  phiên bản admin đã thấy khi mở form (khóa lạc quan); null khi tạo mới
 * @param takeOver true = gỡ các sản phẩm này khỏi chương trình khác đang trùng thời gian (admin đã xác nhận)
 */
public record PromotionRequest(
        String name,
        String slug,
        String type,
        String headline,
        String description,
        String marqueeText,
        String bannerUrl,
        String discountType,
        BigDecimal discountValue,
        Integer priority,
        Instant startsAt,
        Instant endsAt,
        List<Item> items,
        Long version,
        Boolean takeOver) {

    /** @param customPrice giá khuyến mãi đặt riêng cho sản phẩm (null = dùng mức giảm chung) */
    public record Item(String productId, BigDecimal customPrice) {
    }
}
