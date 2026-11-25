package com.mamais01.backend.promotion.controller;

import com.mamais01.backend.model.User;
import com.mamais01.backend.promotion.dto.PromotionRequest;
import com.mamais01.backend.promotion.service.PromotionService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Quản lý chương trình khuyến mãi (chỉ admin). 2 lớp chặn: {@code /api/admin/**} trong SecurityConfig + {@code @PreAuthorize}.
 * Trạng thái và giá khuyến mãi do server tính — không nhận từ trình duyệt.
 */
@RestController
@RequestMapping("/api/admin/promotions")
@PreAuthorize("hasRole('ADMIN')")
public class AdminPromotionController {

    private final PromotionService promotions;

    public AdminPromotionController(PromotionService promotions) {
        this.promotions = promotions;
    }

    /** Lọc: status (DRAFT / SCHEDULED / ACTIVE / PAUSED / ENDED), type, from / to (ISO, giao với thời gian chương trình). */
    @GetMapping
    public Map<String, Object> list(@RequestParam(required = false) String status,
                                    @RequestParam(required = false) String type,
                                    @RequestParam(required = false) Instant from,
                                    @RequestParam(required = false) Instant to) {
        return Map.of("success", true, "promotions", promotions.list(status, type, from, to));
    }

    @GetMapping("/{id}")
    public Map<String, Object> detail(@PathVariable long id) {
        return Map.of("success", true, "promotion", promotions.detail(id));
    }

    @GetMapping("/{id}/preview")
    public Map<String, Object> preview(@PathVariable long id) {
        return promotions.preview(id);
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> create(@RequestBody PromotionRequest req, @AuthenticationPrincipal User admin) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of("success", true, "promotion", promotions.create(req, admin == null ? null : admin.getId())));
    }

    @PutMapping("/{id}")
    public Map<String, Object> update(@PathVariable long id, @RequestBody PromotionRequest req) {
        return Map.of("success", true, "promotion", promotions.update(id, req));
    }

    /** Thao tác trạng thái: publish / pause / resume / end. Body tùy chọn {"version": n} để chống ghi đè. */
    @PostMapping("/{id}/{action:publish|pause|resume|end}")
    public Map<String, Object> transition(@PathVariable long id, @PathVariable String action,
                                          @RequestBody(required = false) Map<String, Object> body) {
        Long version = body != null && body.get("version") instanceof Number n ? n.longValue() : null;
        Map<String, Object> p = switch (action) {
            case "publish" -> promotions.publish(id, version);
            case "pause" -> promotions.pause(id, version);
            case "resume" -> promotions.resume(id, version);
            default -> promotions.end(id, version);
        };
        return Map.of("success", true, "promotion", p);
    }

    @PostMapping("/{id}/duplicate")
    public ResponseEntity<Map<String, Object>> duplicate(@PathVariable long id, @AuthenticationPrincipal User admin) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of("success", true, "promotion", promotions.duplicate(id, admin == null ? null : admin.getId())));
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> delete(@PathVariable long id) {
        promotions.delete(id);
        return Map.of("success", true);
    }

    /** Dò trùng: {"productIds": [...], "startsAt": ISO, "endsAt": ISO, "excludeId": id?}. */
    @PostMapping("/conflicts")
    public Map<String, Object> conflicts(@RequestBody ConflictQuery q) {
        return Map.of("success", true, "conflicts",
                promotions.conflicts(q.productIds(), q.startsAt(), q.endsAt(), q.excludeId()));
    }

    public record ConflictQuery(List<String> productIds, Instant startsAt, Instant endsAt, Long excludeId) {
    }
}
