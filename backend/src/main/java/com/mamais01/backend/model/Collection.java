package com.mamais01.backend.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/**
 * MongoDB document for collections.
 * Maps 1:1 with Mongoose collectionSchema.
 */
@Data
@Document(collection = "collections")
public class Collection {

    @Id
    @JsonProperty("_id")
    private String id;

    private String title;

    private String imageUrl;

    private String link = "/shop";

    private Integer position = 0;

    private boolean isActive = true;

    /**
     * Xóa mềm (B5, task 7.2): thời điểm admin xóa; null = chưa xóa. Không xuất ra JSON (API giữ nguyên) và không nhận từ
     * request. Bản ghi bị xóa không hiện ở đâu nữa nhưng vẫn còn trong CSDL → khôi phục được, đơn cũ / tồn kho / báo cáo
     * vẫn tham chiếu được.
     */
    @com.fasterxml.jackson.annotation.JsonIgnore
    private java.time.Instant deletedAt;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;
}
