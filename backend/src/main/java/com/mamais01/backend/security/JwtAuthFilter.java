package com.mamais01.backend.security;

import com.mamais01.backend.model.User;
import com.mamais01.backend.user.service.UserAccountService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * JWT authentication filter.
 * Extracts Bearer token from Authorization header, validates it,
 * and sets the Spring Security context with user details.
 */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtTokenProvider jwtTokenProvider;
    private final UserAccountService accounts;

    public JwtAuthFilter(JwtTokenProvider jwtTokenProvider, UserAccountService accounts) {
        this.jwtTokenProvider = jwtTokenProvider;
        this.accounts = accounts;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String token = extractToken(request);

        if (token != null && jwtTokenProvider.validateToken(token)) {
            String userId = jwtTokenProvider.getUserIdFromToken(token);
            User user = accounts.findById(userId).orElse(null); // PostgreSQL: tài khoản bị khóa / xóa thì token hết tác dụng ngay

            // Đã đổi mật khẩu sau khi token này được cấp → token cũ hết tác dụng (đăng xuất mọi thiết bị khác)
            if (user != null && user.getPasswordChangedAt() != null) {
                Long pwc = jwtTokenProvider.getPasswordVersion(token);
                boolean stale = pwc != null
                        ? pwc < user.getPasswordChangedAt().toEpochMilli() // token mang phiên bản mật khẩu cũ
                        : jwtTokenProvider.getIssuedAt(token).isBefore(    // token cũ chưa có pwc: so theo giây cấp
                                user.getPasswordChangedAt().truncatedTo(java.time.temporal.ChronoUnit.SECONDS));
                if (stale) user = null;
            }

            if (user != null && user.isActive()) {
                // Build authorities from user role
                String role = "ROLE_" + user.getRole().toUpperCase(); // ROLE_USER or ROLE_ADMIN
                var authorities = List.of(new SimpleGrantedAuthority(role));

                var authentication = new UsernamePasswordAuthenticationToken(user, null, authorities);
                SecurityContextHolder.getContext().setAuthentication(authentication);
            }
        }

        filterChain.doFilter(request, response);
    }

    private String extractToken(HttpServletRequest request) {
        String bearerToken = request.getHeader("Authorization");
        if (StringUtils.hasText(bearerToken) && bearerToken.startsWith("Bearer ")) {
            return bearerToken.substring(7);
        }
        return null;
    }
}
