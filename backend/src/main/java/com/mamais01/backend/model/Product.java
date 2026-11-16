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
 * MongoDB document for products.
 * Maps 1:1 with Mongoose productSchema.
 */
@Data
@Document(collection = "products")
public class Product {

    @Id
    @JsonProperty("_id")
    private String id;

    private String name;

    @Indexed(unique = true)
    private String slug;

    private String description;

    private Double price;

    private Double originalPrice;

    private List<String> images = new ArrayList<>();

    private String category;

    private String gender = "all"; // 'nam', 'nu', 'unisex', 'all'

    private String condition;

    private Integer position = 9999;

    private List<Variant> variants = new ArrayList<>();

    /**
     * Sản phẩm có chia size không. false (vd phụ kiện): cửa hàng ẩn ô chọn size, khách chỉ chọn số lượng; tồn kho nằm ở
     * 1 biến thể {@link #ONE_SIZE}. Sản phẩm cũ (chưa có trường này) = true.
     */
    @JsonProperty("hasSizes")
    private boolean hasSizes = true;

    /** Biến thể duy nhất của sản phẩm không chia size. */
    public static final String ONE_SIZE = "ONE SIZE";

    /** Bộ sưu tập chứa sản phẩm này (id trong collections) — khách bấm vào bộ sưu tập sẽ thấy các sản phẩm của nó. */
    private List<String> collectionIds = new ArrayList<>();

    private List<String> tags = new ArrayList<>();

    @JsonProperty("isFeatured")
    private boolean isFeatured = false;

    @JsonProperty("isActive")
    private boolean isActive = true;

    /**
     * Xóa mềm (B5, task 7.2): thời điểm admin xóa; null = chưa xóa. Không xuất ra JSON (API giữ nguyên) và không nhận từ
     * request. Bản ghi bị xóa không hiện ở đâu nữa nhưng vẫn còn trong CSDL → khôi phục được, đơn cũ / tồn kho / báo cáo
     * vẫn tham chiếu được.
     */
    @com.fasterxml.jackson.annotation.JsonIgnore
    private java.time.Instant deletedAt;

    private List<SizeGuide> sizeGuide = new ArrayList<>();

    private List<Review> reviews = new ArrayList<>();

    private Double rating = 0.0;

    private Integer numReviews = 0;

    private Integer sold = 0;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;
}
