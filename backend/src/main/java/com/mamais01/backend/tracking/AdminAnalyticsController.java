package com.mamais01.backend.tracking;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/** GET /api/admin/analytics?days=7 — chỉ ADMIN (/api/admin/** đã được bảo vệ trong SecurityConfig). */
@RestController
@RequestMapping("/api/admin/analytics")
public class AdminAnalyticsController {

    private final TrackingAnalyticsService analyticsService;

    public AdminAnalyticsController(TrackingAnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> overview(@RequestParam(defaultValue = "7") int days) {
        return ResponseEntity.ok(analyticsService.overview(days));
    }
}
