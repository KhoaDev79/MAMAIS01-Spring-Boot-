package com.mamais01.backend.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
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
 * MongoDB document for users.
 * Maps 1:1 with existing Mongoose User schema.
 * Collection name: "users" (Mongoose default pluralization).
 */
@Data
@Document(collection = "users")
public class User {

    @Id
    @JsonProperty("_id")
    private String id;

    private String name;

    @Indexed(unique = true)
    private String email;

    @JsonIgnore
    private String password;

    private String role = "user"; // "user" | "admin"

    private String avatar = "";

    private String phone = "";

    private List<Address> addresses = new ArrayList<>();

    private List<String> wishlist = new ArrayList<>();

    @JsonProperty("isActive")
    private boolean isActive = true;

    @JsonIgnore
    private String resetPasswordToken;

    @JsonIgnore
    private Instant resetPasswordExpire;

    private String googleId;

    private String authProvider = "local"; // "local" | "google"

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;
}
