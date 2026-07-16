import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Order from '@/models/Order';
import Product from '@/models/Product';
import Coupon from '@/models/Coupon';
import User from '@/models/User';
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from '@/utils/constants';
import sendEmail from '@/lib/sendEmail';

export async function POST(request) {
  try {
    await dbConnect();
    const userId = request.headers.get('x-user-id');
    let user = null;
    if (userId) {
      user = await User.findById(userId);
      if (!user) return NextResponse.json({ message: 'User not found' }, { status: 404 });
    }

    const body = await request.json();
    const { items, shippingInfo, paymentMethod, couponCode } = body;

    if (!items || items.length === 0) {
      return NextResponse.json({ message: 'No order items' }, { status: 400 });
    }

    let itemsPrice = items.reduce((acc, item) => acc + item.price * item.qty, 0);
    let discountAmount = 0;

    if (couponCode) {
      const coupon = await Coupon.findOne({ code: couponCode.toUpperCase(), isActive: true });
      if (coupon) {
        const now = new Date();
        if (coupon.expiresAt && coupon.expiresAt < now) return NextResponse.json({ message: 'Coupon has expired' }, { status: 400 });
        if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) return NextResponse.json({ message: 'Coupon usage limit reached' }, { status: 400 });
        if (itemsPrice < coupon.minOrderValue) return NextResponse.json({ message: `Minimum order value for this coupon is ${coupon.minOrderValue.toLocaleString()}đ` }, { status: 400 });

        if (coupon.discountType === 'percent') {
          discountAmount = (itemsPrice * coupon.discountValue) / 100;
          if (coupon.maxDiscount) discountAmount = Math.min(discountAmount, coupon.maxDiscount);
        } else {
          discountAmount = coupon.discountValue;
        }

        coupon.usedCount += 1;
        if (user && !coupon.usedBy.includes(user._id)) {
          coupon.usedBy.push(user._id);
        }
        await coupon.save();
      }
    }

    const shippingPrice = itemsPrice - discountAmount >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
    const totalPrice = itemsPrice - discountAmount + shippingPrice;

    const orderData = {
      items, shippingInfo, paymentMethod,
      couponCode: couponCode || '', discountAmount, itemsPrice, shippingPrice, totalPrice,
    };
    if (user) {
      orderData.user = user._id;
    } else {
      orderData.isGuest = true;
    }

    // Kiểm tra kho trước khi chốt đơn (Chống bán lố)
    for (const item of items) {
      const product = await Product.findById(item.product);
      if (!product) {
        return NextResponse.json({ message: `Sản phẩm "${item.name}" không còn tồn tại.` }, { status: 400 });
      }
      const variant = product.variants.find(v => v.size === item.size);
      if (!variant) {
        return NextResponse.json({ message: `Sản phẩm "${item.name}" không có size ${item.size}.` }, { status: 400 });
      }
      if (variant.stock < item.qty) {
        return NextResponse.json({ 
          message: `Rất tiếc! "${item.name}" (Size ${item.size}) vừa hết hoặc chỉ còn ${variant.stock} chiếc. Vui lòng giảm số lượng.` 
        }, { status: 400 });
      }
    }

    const order = await Order.create(orderData);

    for (const item of items) {
      await Product.findByIdAndUpdate(item.product, { $inc: { sold: item.qty } });
      await Product.updateOne(
        { _id: item.product, 'variants.size': item.size },
        { $inc: { 'variants.$.stock': -item.qty } }
      );
    }

    // Update user profile with latest shipping info
    if (user) {
      const newAddress = {
        fullName: shippingInfo.fullName,
        phone: shippingInfo.phone,
        street: shippingInfo.street,
        ward: shippingInfo.ward,
        district: shippingInfo.district,
        province: shippingInfo.province,
        isDefault: true
      };
      user.addresses = [newAddress];
      user.name = shippingInfo.fullName;
      user.phone = shippingInfo.phone;
      await user.save({ validateModifiedOnly: true });
    }

    const orderCode = order._id.toString().slice(-6).toUpperCase();
    const itemsHtml = items.map(item => `
        <tr>
          <td style="padding: 15px 0; border-bottom: 1px solid #F0F0F0; font-size: 13px;">
            <div style="font-weight: 500; color: #111;">${item.name}</div>
            <div style="color: #888; font-size: 11px; margin-top: 4px; text-transform: uppercase; letter-spacing: 0.05em;">
              Size: ${item.size}
            </div>
          </td>
          <td style="padding: 15px 0; border-bottom: 1px solid #F0F0F0; font-size: 13px; text-align: center; color: #6B6B6B;">
            x${item.qty}
          </td>
          <td style="padding: 15px 0; border-bottom: 1px solid #F0F0F0; font-size: 13px; text-align: right; color: #111;">
            ${item.price.toLocaleString()}đ
          </td>
        </tr>
      `).join('');

      const htmlEmail = `
      <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #111; line-height: 1.4; padding: 20px;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h1 style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 28px; font-weight: 900; letter-spacing: -0.04em; margin: 0; text-shadow: 0px 2px 4px rgba(0,0,0,0.15);">
            <span style="color: #111;">MAMA</span><span style="color: #999;">IS</span><span style="color: #111;">01</span>
          </h1>
        </div>
        <div style="border-top: 1px solid #E5E5E5; border-bottom: 1px solid #E5E5E5; padding: 12px 0; margin-bottom: 20px;">
          <h2 style="font-size: 14px; letter-spacing: 0.1em; text-transform: uppercase; margin: 0 0 4px 0; color: #111;">Đơn hàng đã được xác nhận</h2>
          <p style="margin: 0; color: #6B6B6B; font-size: 13px;">Mã đơn: <strong style="color: #111; letter-spacing: 0.05em;">#${orderCode}</strong></p>
        </div>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">${itemsHtml.replace(/padding: 15px 0/g, 'padding: 10px 0')}</table>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
          <tr>
            <td style="padding: 12px 0; color: #6B6B6B; font-size: 13px; border-top: 1px solid #E5E5E5;">Phí ship:</td>
            <td style="padding: 12px 0; text-align: right; font-size: 13px; border-top: 1px solid #E5E5E5; color: #111;">${shippingPrice === 0 ? 'Liên hệ' : shippingPrice.toLocaleString() + 'đ'}</td>
          </tr>
          <tr>
            <td style="padding: 12px 0; color: #6B6B6B; font-size: 13px; border-top: 1px solid #E5E5E5;">Thanh toán:</td>
            <td style="padding: 12px 0; text-align: right; font-size: 13px; border-top: 1px solid #E5E5E5; color: #111;">${paymentMethod === 'cod' ? 'Thanh toán khi nhận hàng' : 'Chuyển khoản ngân hàng'}</td>
          </tr>
          <tr>
            <td style="padding: 12px 0 0 0; font-weight: bold; font-size: 14px; color: #111;">TỔNG CỘNG:</td>
            <td style="padding: 12px 0 0 0; text-align: right; font-weight: bold; font-size: 15px; color: #111;">${totalPrice.toLocaleString()}đ</td>
          </tr>
        </table>
        <div style="margin-bottom: 24px; background-color: #FAFAFA; padding: 16px; border-radius: 4px;">
          <h3 style="font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: #888; margin: 0 0 8px 0;">Giao đến:</h3>
          <p style="margin: 0; font-size: 13px; color: #111; line-height: 1.6;">
            <strong style="font-weight: 500;">${shippingInfo.fullName}</strong><br>
            ${shippingInfo.phone}<br>
            ${shippingInfo.street}, ${shippingInfo.ward}<br>
            ${shippingInfo.district}, ${shippingInfo.province}
            ${shippingInfo.note ? `<br><br><strong style="font-weight: 500; color: #666;">Ghi chú:</strong> ${shippingInfo.note}` : ''}
          </p>
        </div>
        <div style="text-align: center; margin-top: 24px; border-top: 1px solid #E5E5E5; padding-top: 20px;">
          <p style="margin: 0 0 6px 0; font-size: 13px; color: #111; font-weight: 500;">Cảm ơn bạn đã tin tưởng <span style="font-weight: 900; letter-spacing: -0.04em;"><span style="color: #111;">MAMA</span><span style="color: #999;">IS</span><span style="color: #111;">01</span></span>.</p>
          <p style="margin: 0 0 20px 0; font-size: 13px; color: #6B6B6B;">Đơn hàng sẽ được xử lý trong 1-2 ngày làm việc.</p>
          <p style="margin: 0; font-size: 11px; color: #999; text-transform: uppercase; letter-spacing: 0.05em;">&copy; 2026 <span style="font-weight: 900; letter-spacing: -0.04em;"><span style="color: #999;">MAMA</span><span style="color: #ccc;">IS</span><span style="color: #999;">01</span></span>. ALL RIGHTS RESERVED.</p>
        </div>
      </div>`;

    if (user?.email) {
      sendEmail({
        to: user.email,
        subject: `[MAMAIS01] Xác nhận đơn hàng #${orderCode}`,
        html: htmlEmail
      }).catch(err => console.error('Customer Email sending failed:', err));
    }

    // Luôn gửi email thông báo cho Admin
    sendEmail({
      to: process.env.EMAIL_USER,
      subject: `[ĐƠN HÀNG MỚI] Khách hàng ${shippingInfo.fullName} vừa đặt hàng #${orderCode}`,
      html: htmlEmail
    }).catch(err => console.error('Admin Email sending failed:', err));

    return NextResponse.json({ success: true, order }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
