package com.mamais01.backend.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.DocumentReference;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * MongoDB document for orders.
 * Maps 1:1 with Mongoose orderSchema.
 */
@Data
@Document(collection = "orders")
public class Order {

    @Id
    @JsonProperty("_id")
    private String id;

    // Use string to represent ObjectId reference to User
    private String user;

    // Optional: DocumentReference if we need auto-population, but storing as String is safer for simple migration
    // If we need to populate, we can use @DocumentReference(lazy=true) or manual fetching.
    // In our controllers, we might need to fetch the User separately to include email/name if not embedded.

    private boolean isGuest = false;

    private List<OrderItem> items = new ArrayList<>();

    private ShippingInfo shippingInfo;

    private String paymentMethod = "cod"; // cod, bank_transfer, momo

    private String paymentStatus = "pending"; // pending, paid, failed, refunded

    private String orderStatus = "pending"; // pending, confirmed, shipping, completed, cancelled

    private String couponCode = "";

    private Double discountAmount = 0.0;

    private Double itemsPrice;

    private Double shippingPrice = 0.0;

    private Double totalPrice;

    private Instant cancelledAt;

    private String cancelledReason;

    private Instant deliveredAt;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;
    
    // Virtual field for populated user (optional, can be populated in service layer)
    @org.springframework.data.annotation.Transient
    private UserDto userObj;

    @Data
    public static class UserDto {
        @JsonProperty("_id")
        private String id;
        private String name;
        private String email;
    }
}
