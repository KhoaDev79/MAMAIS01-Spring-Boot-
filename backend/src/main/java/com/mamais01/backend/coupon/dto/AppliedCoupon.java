package com.mamais01.backend.coupon.dto;

/** Kết quả áp mã vào 1 đơn: mã chuẩn (in hoa) và số tiền được giảm (đồng, đã làm tròn, không vượt tiền hàng). */
public record AppliedCoupon(String code, long discountAmount) {
}
