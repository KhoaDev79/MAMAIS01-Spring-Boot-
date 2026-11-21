package com.mamais01.backend.shipping;

import com.mamais01.backend.model.Order;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;

/**
 * SPX Express MÔ PHỎNG: không gọi hãng thật, tự sinh mã vận đơn dạng {@code SPXVN} + 12 chữ số (giống mã SPX thật).
 * Bật mặc định ({@code shipping.provider=mock-spx}).
 */
@Component
@ConditionalOnProperty(name = "shipping.provider", havingValue = "mock-spx", matchIfMissing = true)
public class MockSpxProvider implements ShippingProvider {

    static final String PREFIX = "SPXVN";
    private static final int DIGITS = 12;
    private final SecureRandom random = new SecureRandom();

    @Override
    public String code() {
        return "spx";
    }

    @Override
    public String displayName() {
        return "SPX Express";
    }

    @Override
    public String createTrackingNumber(Order order) {
        StringBuilder sb = new StringBuilder(PREFIX);
        for (int i = 0; i < DIGITS; i++) sb.append(random.nextInt(10));
        return sb.toString();
    }
}
