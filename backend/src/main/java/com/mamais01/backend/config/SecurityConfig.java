package com.mamais01.backend.config;

import com.mamais01.backend.common.web.RequestIdFilter;
import com.mamais01.backend.security.JwtAuthFilter;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity // bật @PreAuthorize (trước đây bị bỏ qua → khách thường sửa/xóa được sản phẩm)
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;

    @Value("${app.cors.allowed-origins}")
    private String allowedOrigins;

    @Autowired
    public SecurityConfig(JwtAuthFilter jwtAuthFilter) {
        this.jwtAuthFilter = jwtAuthFilter;
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // === Public endpoints ===
                        .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/register", "/api/auth/google",
                                "/api/auth/forgot-password", "/api/auth/reset-password",
                                "/api/auth/email-code", "/api/auth/email-code/check", "/api/auth/email-code/verify").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/products/**", "/api/collections/**", "/api/site-images", "/api/shop-layout", "/api/page-layouts/*").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/orders", "/api/orders/track").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/coupons/validate", "/api/chat", "/api/events").permitAll()
                        // Chương trình khuyến mãi: đang chạy, trang chương trình, giá hiện tại cho giỏ hàng (chỉ đọc)
                        .requestMatchers(HttpMethod.GET, "/api/promotions/active", "/api/promotions/*").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/promotions/prices").permitAll()

                        // === Admin endpoints ===
                        // === Health check: công khai chỉ trạng thái UP/DOWN; chi tiết chỉ ADMIN (management.endpoint.health) ===
                        .requestMatchers(HttpMethod.GET, "/actuator/health", "/actuator/health/**").permitAll()
                        .requestMatchers("/actuator/**").hasRole("ADMIN")
                        // === Swagger: chỉ tồn tại khi SWAGGER_ENABLED=true (môi trường phát triển) ===
                        .requestMatchers(HttpMethod.GET, "/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()

                        .requestMatchers("/api/admin/**").hasRole("ADMIN")
                        // Ghi danh mục (sản phẩm / bộ sưu tập) chỉ admin — lớp chặn thứ 2 bên cạnh @PreAuthorize
                        .requestMatchers(HttpMethod.POST, "/api/products", "/api/products/*/restore", "/api/collections").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/products/*", "/api/collections/*").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/products/*", "/api/collections/*").hasRole("ADMIN")
                        .requestMatchers("/api/auth/users/**").hasRole("ADMIN")

                        // === All other API endpoints require authentication ===
                        .requestMatchers("/api/**").authenticated()

                        // === Non-API requests are allowed (not our concern) ===
                        .anyRequest().permitAll()
                )
                // Chưa đăng nhập / token hết hạn → 401 (trước đây 403 → trình duyệt không biết phải đăng nhập lại)
                .exceptionHandling(ex -> ex.authenticationEntryPoint((req, res, e) -> {
                    res.setStatus(401);
                    res.setContentType("application/json;charset=UTF-8");
                    res.getWriter().write("{\"message\":\"Vui lòng đăng nhập\"}");
                }))
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        List<String> origins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
        config.setAllowedOrigins(origins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setExposedHeaders(List.of(RequestIdFilter.HEADER, "Idempotent-Replayed")); // trình duyệt đọc được mã truy vết
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", config);
        return source;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }
}
