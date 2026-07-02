import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Order from '@/models/Order';
import Product from '@/models/Product';
import User from '@/models/User';
import { decodeToken } from '@/lib/auth';

export async function PUT(request, { params }) {
  try {
    const resolvedParams = await params;
    await dbConnect();
    
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    const token = authHeader.split(' ')[1];
    const decoded = decodeToken(token);
    if (!decoded) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    const user = await User.findById(decoded.id);
    if (!user || user.role !== 'admin') return NextResponse.json({ message: 'Not authorized as an admin' }, { status: 403 });

    const body = await request.json();
    const { orderStatus, paymentStatus } = body;
    const order = await Order.findById(resolvedParams.id);

    if (!order) return NextResponse.json({ message: 'Order not found' }, { status: 404 });
    const previousStatus = order.orderStatus;

    if (orderStatus) order.orderStatus = orderStatus;
    if (paymentStatus) order.paymentStatus = paymentStatus;
    if (orderStatus === 'completed') order.deliveredAt = new Date();

    if (orderStatus === 'cancelled' && previousStatus !== 'cancelled') {
      order.cancelledAt = new Date();
      for (const item of order.items) {
        await Product.findByIdAndUpdate(item.product, { $inc: { sold: -item.qty } });
        await Product.updateOne(
          { _id: item.product, 'variants.size': item.size, 'variants.color': item.color },
          { $inc: { 'variants.$.stock': item.qty } }
        );
      }
    }

    await order.save();
    return NextResponse.json({ success: true, order });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
