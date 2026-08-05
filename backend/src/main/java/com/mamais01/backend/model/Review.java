package com.mamais01.backend.model;

import lombok.Data;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import java.time.Instant;

/**
 * Embedded document for Product reviews.
 * Maps to Mongoose reviewSchema.
 */
@Data
public class Review {
    // Storing user ID as String referencing the User collection
    private String user;
    private String name;
    private Integer rating;
    private String comment;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;
}
