import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Coupon from '@/models/Coupon';

export async function POST(request) {
  try {
    await dbConnect();
    const userId = request.headers.get('x-user-id');
    if (!userId) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const { code, orderTotal } = body;

    if (!code) return NextResponse.json({ message: 'Coupon code is required' }, { status: 400 });

    const coupon = await Coupon.findOne({ code: code.toUpperCase(), isActive: true });
    if (!coupon) return NextResponse.json({ message: 'Invalid or expired coupon code' }, { status: 404 });

    const now = new Date();
    if (coupon.expiresAt && coupon.expiresAt < now) return NextResponse.json({ message: 'Coupon has expired' }, { status: 400 });
    if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) return NextResponse.json({ message: 'Coupon usage limit reached' }, { status: 400 });
    if (orderTotal < coupon.minOrderValue) return NextResponse.json({ message: `Minimum order value is ${coupon.minOrderValue.toLocaleString('vi-VN')}đ` }, { status: 400 });

    let discountAmount = 0;
    if (coupon.discountType === 'percent') {
      discountAmount = (orderTotal * coupon.discountValue) / 100;
      if (coupon.maxDiscount) discountAmount = Math.min(discountAmount, coupon.maxDiscount);
    } else {
      discountAmount = coupon.discountValue;
    }

    return NextResponse.json({
      success: true,
      coupon: { code: coupon.code, discountType: coupon.discountType, discountValue: coupon.discountValue, description: coupon.description },
      discountAmount: Math.round(discountAmount),
    });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
