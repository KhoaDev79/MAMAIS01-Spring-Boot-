package com.mamais01.backend.promotion.entity;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

/**
 * Chương trình khuyến mãi (bảng {@code promotions}). {@code state} là trạng thái admin đặt; trạng thái hiển thị tính bằng
 * {@link com.mamais01.backend.promotion.service.PromotionStatus#of}.
 */
@Getter
@Setter
@Entity
@Table(name = "promotions")
public class PromotionEntity {

    public static final String STATE_DRAFT = "DRAFT";
    public static final String STATE_PUBLISHED = "PUBLISHED";
    public static final String STATE_PAUSED = "PAUSED";
    public static final String STATE_ENDED = "ENDED";

    public static final String DISCOUNT_PERCENT = "PERCENT";
    public static final String DISCOUNT_FIXED = "FIXED";
    public static final String DISCOUNT_CUSTOM = "CUSTOM";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 80)
    private String slug;

    @Column(nullable = false, length = 80)
    private String name;

    @Column(nullable = false, length = 20)
    private String type;

    @Column(length = 120)
    private String headline;

    @Column(length = 500)
    private String description;

    @Column(name = "marquee_text", length = 160)
    private String marqueeText;

    @Column(name = "banner_url", length = 500)
    private String bannerUrl;

    @Column(name = "discount_type", nullable = false, length = 10)
    private String discountType;

    @Column(name = "discount_value", nullable = false, precision = 12, scale = 2)
    private BigDecimal discountValue = BigDecimal.ZERO;

    @Column(nullable = false)
    private int priority;

    @Column(name = "starts_at", nullable = false)
    private Instant startsAt;

    @Column(name = "ends_at", nullable = false)
    private Instant endsAt;

    @Column(nullable = false, length = 10)
    private String state = STATE_DRAFT;

    @Column(name = "ended_at")
    private Instant endedAt;

    @Column(name = "created_by", length = 64)
    private String createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Khóa lạc quan: 2 admin cùng sửa 1 chương trình → người sau nhận 409 thay vì ghi đè âm thầm. */
    @Version
    private long version;

    @ElementCollection(fetch = FetchType.EAGER)
    @org.hibernate.annotations.BatchSize(size = 100) // danh sách admin / dò trùng: nạp sản phẩm của nhiều chương trình trong 1 truy vấn (tránh N+1)
    @CollectionTable(name = "promotion_products", joinColumns = @JoinColumn(name = "promotion_id"))
    private List<PromotionItem> items = new ArrayList<>();

    @PrePersist
    void onCreate() {
        Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now().truncatedTo(ChronoUnit.MILLIS);
    }
}
