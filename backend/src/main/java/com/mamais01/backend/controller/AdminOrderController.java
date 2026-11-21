package com.mamais01.backend.controller;

import com.mamais01.backend.common.web.Pagination;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.service.OrderService;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/orders")
@PreAuthorize("hasRole('ADMIN')")
public class AdminOrderController {

    private final OrderService orderService;

    private final com.mamais01.backend.service.OrderReportService reports;

    public AdminOrderController(OrderService orderService, com.mamais01.backend.service.OrderReportService reports) {
        this.orderService = orderService;
        this.reports = reports;
    }

    // GET /api/admin/orders
    @GetMapping
    public ResponseEntity<Map<String, Object>> getAllOrders(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String paymentStatus,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "createdAt") String sort,
            @RequestParam(defaultValue = "desc") String order,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int limit) {

        page = Pagination.page(page);   // A10: page < 1 → 1
        limit = Pagination.limit(limit); // A10: limit trong khoảng 1..100

        Page<Order> orderPage = orderService.getAllOrders(status, paymentStatus, search, sort, order, page, limit);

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

    // PUT /api/admin/orders/{id}/status
    @PutMapping("/{id}/status")
    public ResponseEntity<Map<String, Object>> updateOrderStatus(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            @org.springframework.security.core.annotation.AuthenticationPrincipal com.mamais01.backend.model.User admin) {
        String orderStatus = body.get("orderStatus");
        String paymentStatus = body.get("paymentStatus");

        // Lịch sử trạng thái ghi đúng tài khoản admin thực hiện (A3)
        Order updated = orderService.updateOrderStatus(id, orderStatus, paymentStatus, admin != null ? admin.getId() : "admin");
        return ResponseEntity.ok(Map.of("success", true, "order", updated));
    }

    // PUT /api/admin/orders/{id}/shipping
    @PutMapping("/{id}/shipping")
    public ResponseEntity<Map<String, Object>> updateOrderShippingInfo(
            @PathVariable String id,
            @RequestBody com.mamais01.backend.model.ShippingInfo shippingInfo,
            @org.springframework.security.core.annotation.AuthenticationPrincipal com.mamais01.backend.model.User admin) {

        Order updated = orderService.updateOrderShippingInfo(id, shippingInfo, admin != null ? admin.getId() : "admin");
        return ResponseEntity.ok(Map.of("success", true, "order", updated));
    }

    // POST /api/admin/orders/{id}/shipment — tạo vận đơn (đơn đã xác nhận → đang giao)
    @PostMapping("/{id}/shipment")
    public ResponseEntity<Map<String, Object>> createShipment(
            @PathVariable String id,
            @org.springframework.security.core.annotation.AuthenticationPrincipal com.mamais01.backend.model.User admin) {
        Order order = orderService.createShipment(id, admin != null ? admin.getId() : "admin");
        return ResponseEntity.ok(Map.of("success", true, "order", order));
    }

    /** Tối đa số đơn mỗi lần tạo vận đơn hàng loạt. */
    static final int MAX_BATCH = 50;

    // POST /api/admin/orders/shipments {ids:[...]} — tạo vận đơn hàng loạt; đơn lỗi không làm hỏng cả lô
    @PostMapping("/shipments")
    public ResponseEntity<Map<String, Object>> createShipments(
            @RequestBody Map<String, java.util.List<String>> body,
            @org.springframework.security.core.annotation.AuthenticationPrincipal com.mamais01.backend.model.User admin) {
        java.util.List<String> raw = body == null ? null : body.get("ids");
        if (raw == null || raw.isEmpty()) throw com.mamais01.backend.exception.ApiException.badRequest("Chưa chọn đơn hàng nào");
        java.util.Set<String> ids = new java.util.LinkedHashSet<>();
        for (String id : raw) if (id != null && !id.isBlank()) ids.add(id.trim());
        if (ids.size() > MAX_BATCH) {
            throw com.mamais01.backend.exception.ApiException.badRequest("Mỗi lần tạo tối đa " + MAX_BATCH + " vận đơn");
        }
        String actor = admin != null ? admin.getId() : "admin";
        java.util.List<Map<String, Object>> results = new java.util.ArrayList<>();
        int created = 0;
        for (String id : ids) {
            Map<String, Object> r = new java.util.LinkedHashMap<>();
            r.put("id", id);
            try {
                // Mỗi đơn 1 giao dịch riêng (gọi qua proxy service)
                Order o = orderService.createShipment(id, actor);
                r.put("ok", true);
                r.put("trackingNumber", o.getTrackingNumber());
                created++;
            } catch (com.mamais01.backend.exception.ApiException e) {
                r.put("ok", false);
                r.put("message", e.getMessage());
            } catch (org.springframework.orm.ObjectOptimisticLockingFailureException e) {
                r.put("ok", false);
                r.put("message", "Đơn vừa được cập nhật ở nơi khác, hãy thử lại");
            }
            results.add(r);
        }
        return ResponseEntity.ok(Map.of("success", true, "created", created, "results", results));
    }

    // GET /api/admin/orders/stats
    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getAdminStats() {
        Map<String, Object> stats = reports.adminStats();
        return ResponseEntity.ok(Map.of("success", true, "stats", stats));
    }

    // GET /api/admin/orders/reports
    @GetMapping("/reports")
    public ResponseEntity<Map<String, Object>> getAdminReports(
            @RequestParam(defaultValue = "30") int days) {
        Map<String, Object> data = reports.adminReports(days);

        return ResponseEntity.ok(Map.of(
            "success", true,
            "revenueByDay", data.get("revenueByDay"),
            "topProducts", data.get("topProducts"),
            "ordersByStatus", data.get("ordersByStatus")
        ));
    }
}
