package com.mamais01.backend.controller;

import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.common.web.Pagination;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.User;
import com.mamais01.backend.service.OrderService;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;
    private final com.mamais01.backend.service.OrderPlacementService placement;
    private final com.mamais01.backend.common.ratelimit.PublicApiLimits limits;
    private final com.mamais01.backend.common.web.TurnstileVerifier turnstile;
    private final com.mamais01.backend.common.web.ClientIp clientIp;

    public OrderController(OrderService orderService, com.mamais01.backend.service.OrderPlacementService placement,
                           com.mamais01.backend.common.ratelimit.PublicApiLimits limits,
                           com.mamais01.backend.common.web.TurnstileVerifier turnstile,
                           com.mamais01.backend.common.web.ClientIp clientIp) {
        this.orderService = orderService;
        this.placement = placement;
        this.limits = limits;
        this.turnstile = turnstile;
        this.clientIp = clientIp;
    }

    // POST /api/orders (Public / Protected mixed)
    @PostMapping
    public ResponseEntity<Map<String, Object>> createOrder(
            @RequestBody Order order,
            @AuthenticationPrincipal User currentUser,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @RequestHeader(value = "CF-Turnstile-Response", required = false) String turnstileToken,
            jakarta.servlet.http.HttpServletRequest http) {
        limits.orderCreate(http); // chống bot đặt đơn ảo giữ hết tồn kho
        // người thật mới đặt được (Cloudflare Turnstile); token gửi ở header vì body là chính đơn hàng
        turnstile.verify(turnstileToken, com.mamais01.backend.common.web.TurnstileVerifier.ACTION_CHECKOUT, clientIp.of(http));
        var placed = placement.place(order, currentUser, idempotencyKey);
        // Gửi trùng → trả lại đúng đơn đã tạo (cùng mã 201 như lần đầu), kèm header báo đây là kết quả cũ
        return ResponseEntity.status(HttpStatus.CREATED)
                .header("Idempotent-Replayed", String.valueOf(placed.replayed()))
                .body(Map.of("success", true, "order", placed.order()));
    }

    // GET /api/orders/my
    @GetMapping("/my")
    public ResponseEntity<Map<String, Object>> getMyOrders(
            @AuthenticationPrincipal User currentUser,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int limit) {

        page = Pagination.page(page);   // A10: page < 1 → 1
        limit = Pagination.limit(limit); // A10: limit trong khoảng 1..100
        if (q != null && q.length() > 100) q = q.substring(0, 100);

        Page<Order> orderPage = orderService.getMyOrders(currentUser, status, q, page, limit);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "orders", orderPage.getContent(),
                "pagination", Map.of(
                        "page", page,
                        "limit", limit,
                        "total", orderPage.getTotalElements(),
                        "pages", orderPage.getTotalPages()
                )
        ));
    }

    // GET /api/orders/my/counts — số đơn theo từng trạng thái (số trên các tab, 9.3)
    @GetMapping("/my/counts")
    public ResponseEntity<Map<String, Object>> getMyOrderCounts(@AuthenticationPrincipal User currentUser) {
        return ResponseEntity.ok(Map.of("success", true, "counts", orderService.getMyOrderCounts(currentUser)));
    }

    // POST /api/orders/track (Public) — body: { "code": "ABCD1234", "phone": "09xxxxxxxx" }
    @PostMapping("/track")
    public ResponseEntity<Map<String, Object>> trackOrder(@RequestBody Map<String, String> body,
                                                          jakarta.servlet.http.HttpServletRequest http) {
        limits.orderTrack(http); // chống dò mã đơn
        Map<String, Object> order = orderService.trackOrder(body.get("code"), body.get("phone"));
        return ResponseEntity.ok(Map.of("success", true, "order", order));
    }

    // GET /api/orders/{id}
    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> getOrderById(
            @PathVariable String id,
            @AuthenticationPrincipal User currentUser) {
        Order order = orderService.getOrderById(id, currentUser);
        // 9.3: kèm dòng thời gian trạng thái (trạng thái + thời điểm) — thêm khóa mới, "order" giữ nguyên
        return ResponseEntity.ok(Map.of("success", true, "order", order,
                "history", orderService.getOrderTimeline(id, currentUser)));
    }

    /**
     * PUT /api/orders/{id}/cancel — KHÁCH KHÔNG ĐƯỢC TỰ HỦY ĐƠN (chủ shop chốt 15/11): chỉ admin hủy qua
     * {@code PUT /api/admin/orders/{id}/status}. Giữ đường dẫn để trình duyệt / app cũ nhận thông báo rõ ràng thay vì 404.
     */
    @PutMapping("/{id}/cancel")
    public ResponseEntity<Map<String, Object>> cancelOrder(@PathVariable String id) {
        throw ApiException.forbidden("Đơn hàng chỉ được hủy bởi shop. Vui lòng liên hệ shop nếu bạn cần hủy đơn");
    }
}
