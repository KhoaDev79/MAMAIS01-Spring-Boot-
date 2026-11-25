package com.mamais01.backend.promotion.service;

import com.mamais01.backend.promotion.entity.PromotionEntity;

import java.time.Instant;

/**
 * Trạng thái HIỂN THỊ của chương trình, tính từ trạng thái admin đặt + thời gian + giờ hiện tại (không lưu trong CSDL).
 * Vì tính lại ở mỗi lần đọc nên chương trình tự "bật" đúng lúc bắt đầu và tự "tắt" đúng lúc kết thúc, kể cả khi không
 * có ai mở trang quản trị hay website. Khung thời gian: [bắt đầu, kết thúc).
 */
public enum PromotionStatus {
    DRAFT, SCHEDULED, ACTIVE, PAUSED, ENDED;

    public static PromotionStatus of(String state, Instant startsAt, Instant endsAt, Instant now) {
        if (PromotionEntity.STATE_DRAFT.equals(state)) return DRAFT;
        if (PromotionEntity.STATE_ENDED.equals(state) || !now.isBefore(endsAt)) return ENDED;
        if (PromotionEntity.STATE_PAUSED.equals(state)) return PAUSED;
        return now.isBefore(startsAt) ? SCHEDULED : ACTIVE;
    }

    public static PromotionStatus of(PromotionEntity p, Instant now) {
        return of(p.getState(), p.getStartsAt(), p.getEndsAt(), now);
    }
}
