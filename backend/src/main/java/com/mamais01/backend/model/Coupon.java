package com.mamais01.backend.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * MongoDB document for coupons.
 * Maps 1:1 with Mongoose couponSchema.
 */
@Data
@Document(collection = "coupons")
public class Coupon {

    @Id
    @JsonProperty("_id")
    private String id;

    @Indexed(unique = true)
    private String code;

    private String description = "";

    private String discountType; // percent, fixed

    private Double discountValue;

    private Double minOrderValue = 0.0;

    private Double maxDiscount;

    private Integer maxUses; // null = unlimited

    private Integer usedCount = 0;

    private List<String> usedBy = new ArrayList<>();

    private Instant expiresAt;

    @JsonProperty("isActive")
    private boolean isActive = true;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;
}
