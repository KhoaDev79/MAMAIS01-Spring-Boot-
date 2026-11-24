package com.mamais01.backend.catalog.document;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Bố cục 1 trang nội dung do admin tự xếp (Admin → Product Grid): trang The New, Trang chủ.
 * Collection "page_layouts", mỗi trang 1 bản ghi (id = tên trang, xem PageLayoutService.PAGES).
 * Không có bản ghi = trang dùng bố cục mặc định trong code.
 */
@Data
@Document(collection = "page_layouts")
public class PageLayout {

    /** Tên trang: "the-new" | "home". */
    @Id
    private String id;
    /** Các khối theo thứ tự từ trên xuống. */
    private List<Block> blocks = new ArrayList<>();
    private Instant updatedAt;
    private String updatedBy;

    /**
     * 1 khối: loại (xem PageLayoutService.TYPES) + ảnh / video admin tải lên + chữ của dải chữ dưới khối.
     */
    @Data
    public static class Block {
        private String type;
        /** Ẩn tạm khối (vẫn giữ trong bố cục). */
        private boolean hidden;
        private String kicker;
        private String title;
        private String tagline;
        /** Các dòng mô tả (cột phải dải chữ). */
        private List<String> notes = new ArrayList<>();
        /** Danh sách đánh số "001 - …" (cột trái) khi khối không có chú thích ảnh. */
        private List<String> items = new ArrayList<>();
        private List<Media> media = new ArrayList<>();
        /** Khối sản phẩm: số sản phẩm tối đa. */
        private Integer count;
    }

    /**
     * Ảnh / video admin tải lên + chú thích ngắn (tùy chọn).
     * Khối sản phẩm (products, productsGrid): mỗi ô = 1 sản phẩm admin chọn ({@code product}, id) + ảnh nào của sản phẩm
     * đó ({@code url}, 1 trong các ảnh sản phẩm; trống = ảnh đầu); ô trống → tự lấy sản phẩm nổi bật.
     */
    @Data
    public static class Media {
        private String url;
        private String caption;
        private String product;
    }
}
