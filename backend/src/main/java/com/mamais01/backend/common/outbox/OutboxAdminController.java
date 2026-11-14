package com.mamais01.backend.common.outbox;

import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Quản trị hàng chờ sự kiện (task 7.3) — chỉ ADMIN (/api/admin/**): xem email / đồng bộ đang chờ hoặc bị lỗi, gửi lại
 * sau khi đã sửa nguyên nhân. Thay cho việc phải chạy SQL tay (sự cố mật khẩu Gmail ngày 14/11).
 */
@RestController
@RequestMapping("/api/admin/outbox")
public class OutboxAdminController {

    private static final Logger log = LoggerFactory.getLogger(OutboxAdminController.class);
    private static final Map<String, String> LABELS = Map.of(
            "OrderConfirmationEmail", "Email xác nhận đơn hàng",
            "OrderStatusEmail", "Email cập nhật trạng thái đơn",
            "StockChanged", "Đồng bộ tồn kho sang MongoDB");

    private final OutboxService outbox;

    public OutboxAdminController(OutboxService outbox) {
        this.outbox = outbox;
    }

    @GetMapping
    public Map<String, Object> list() {
        List<Map<String, Object>> items = outbox.unfinished().stream().map(OutboxAdminController::view).toList();
        return Map.of("success", true, "stats", outbox.stats(), "maxAttempts", OutboxService.MAX_ATTEMPTS, "events", items);
    }

    @PostMapping("/{id}/retry")
    public ResponseEntity<Map<String, Object>> retry(@PathVariable Long id, @AuthenticationPrincipal User admin) {
        if (!outbox.retry(id)) throw ApiException.badRequest("Sự kiện không ở trạng thái lỗi (đã xong hoặc đang chờ xử lý)");
        log.info("[outbox] Admin {} gửi lại sự kiện #{}", admin == null ? "?" : admin.getId(), id);
        return ResponseEntity.ok(Map.of("success", true, "requeued", 1));
    }

    @PostMapping("/retry-failed")
    public ResponseEntity<Map<String, Object>> retryAll(@AuthenticationPrincipal User admin) {
        int n = outbox.retryAllFailed();
        log.info("[outbox] Admin {} gửi lại {} sự kiện lỗi", admin == null ? "?" : admin.getId(), n);
        return ResponseEntity.ok(Map.of("success", true, "requeued", n));
    }

    private static Map<String, Object> view(OutboxEventEntity e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId());
        m.put("type", e.getEventType());
        m.put("label", LABELS.getOrDefault(e.getEventType(), e.getEventType()));
        // Đơn hàng: hiện mã 8 ký tự như trên website (#ABCD1234); khác: id đối tượng
        String ref = e.getAggregateId();
        m.put("ref", "order".equals(e.getAggregateType()) && ref != null && ref.length() >= 8
                ? "#" + ref.substring(ref.length() - 8).toUpperCase() : ref);
        m.put("status", e.getStatus());
        m.put("attempts", e.getAttempts());
        m.put("gaveUp", OutboxService.gaveUp(e));
        String err = e.getLastError();
        m.put("lastError", err == null ? null : err.length() > 300 ? err.substring(0, 300) + "…" : err);
        m.put("nextAttemptAt", e.getAvailableAt());
        m.put("createdAt", e.getCreatedAt());
        return m;
    }
}
