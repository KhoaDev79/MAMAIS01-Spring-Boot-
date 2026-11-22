package com.mamais01.backend.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Thông tin chung cho tài liệu API (Swagger UI tại /swagger-ui.html khi SWAGGER_ENABLED=true).
 * Nút "Authorize" cho phép dán JWT để thử các API cần đăng nhập / quyền ADMIN.
 */
@Configuration
public class OpenApiConfig {

    private static final String BEARER = "bearerAuth";

    @Bean
    OpenAPI mamais01OpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("MAMAÉ Atelier API")
                        .version("v1")
                        .description("API backend website thời trang MAMAÉ Atelier: sản phẩm, đơn hàng, mã giảm giá, tài khoản, "
                                + "chatbot AI (Spring AI), tracking. Dữ liệu: PostgreSQL + MongoDB + Redis."))
                .components(new Components().addSecuritySchemes(BEARER, new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")))
                .addSecurityItem(new SecurityRequirement().addList(BEARER));
    }
}
