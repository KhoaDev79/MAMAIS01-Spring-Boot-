package com.mamais01.backend.order.controller;

import com.mamais01.backend.model.User;
import com.mamais01.backend.order.service.MembershipService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/**
 * Hạng thành viên (9.2): thẻ thành viên của khách (cần đăng nhập) và cấu hình mốc / % cho admin (/api/admin/** chỉ ADMIN).
 */
@RestController
public class MembershipController {

    private final MembershipService membership;

    public MembershipController(MembershipService membership) {
        this.membership = membership;
    }

    @GetMapping("/api/users/me/membership")
    public Map<String, Object> mine(@AuthenticationPrincipal User currentUser) {
        return Map.of("success", true, "membership", membership.summary(currentUser.getId()));
    }

    @GetMapping("/api/admin/membership/tiers")
    public Map<String, Object> tiers() {
        return Map.of("success", true, "tiers", membership.tiers());
    }

    public record TiersRequest(List<MembershipService.Tier> tiers) {
    }

    @PutMapping("/api/admin/membership/tiers")
    public Map<String, Object> update(@RequestBody TiersRequest body) {
        return Map.of("success", true, "tiers", membership.update(body.tiers() == null ? List.of() : body.tiers()));
    }
}
