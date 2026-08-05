package com.mamais01.backend.repository;

import com.mamais01.backend.model.Coupon;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.Optional;

public interface CouponRepository extends MongoRepository<Coupon, String> {
    Optional<Coupon> findByCodeIgnoreCaseAndIsActiveTrue(String code);
}
