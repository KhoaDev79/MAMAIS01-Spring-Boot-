package com.mamais01.backend.tracking;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.Map;

/**
 * 1 sự kiện hành vi người dùng (collection "tracking_events").
 *
 * Không lưu IP, user agent, nội dung tin nhắn chat hay thông tin cá nhân. Chỉ lưu:
 * id ẩn danh của trình duyệt, id phiên, userId (nếu đã đăng nhập, lấy từ JWT phía server),
 * trang đang xem và vài thuộc tính của sự kiện (id sản phẩm, size, giá trị đơn...).
 * Tự xóa sau 180 ngày (TTL index, xem TrackingService).
 */
@Data
@Document(collection = "tracking_events")
public class TrackingEvent {

    @Id
    private String id;

    /** Tên sự kiện, ví dụ page_view, view_product, add_to_cart, purchase, chat_open. */
    private String event;

    /** "client": gửi từ trình duyệt; "server": backend tự ghi (ví dụ chat_response). */
    private String source;

    private String anonymousId;
    private String sessionId;
    private String userId;
    private String path;
    private Map<String, Object> properties;

    /** Thời điểm xảy ra ở trình duyệt (tham khảo) và thời điểm server nhận (dùng để thống kê). */
    private Instant clientTime;
    private Instant createdAt;
}
