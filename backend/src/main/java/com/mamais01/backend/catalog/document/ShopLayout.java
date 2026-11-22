package com.mamais01.backend.catalog.document;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Bố cục trang Shop do admin tự xếp (trang Admin → Product Grid). Collection "shop_layout", chỉ 1 bản ghi (id "shop").
 * Không có bản ghi = trang Shop dùng bố cục tự động theo Vị trí.
 */
@Data
@Document(collection = "shop_layout")
public class ShopLayout {
    public static final String ID = "shop";

    @Id
    private String id = ID;
    /** Các khối theo thứ tự từ trên xuống. */
    private List<Block> blocks = new ArrayList<>();
    private Instant updatedAt;
    private String updatedBy;

    /** 1 khối: loại + sản phẩm + ảnh admin tải lên (số lượng theo loại — xem ShopLayoutService.TYPES). */
    @Data
    public static class Block {
        private String type;
        private List<String> productIds = new ArrayList<>();
        private List<Image> images = new ArrayList<>();
    }

    /** Ảnh giới thiệu / quảng cáo admin tải lên: đường dẫn ảnh, link khi bấm (tùy chọn), chú thích ngắn (tùy chọn). */
    @Data
    public static class Image {
        private String url;
        private String link;
        private String caption;
    }
}
