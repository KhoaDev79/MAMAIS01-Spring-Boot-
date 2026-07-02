import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Order from '@/models/Order';
import Product from '@/models/Product';

export async function PUT(request, { params }) {
  try {
    const resolvedParams = await params;
    await dbConnect();
    const userId = request.headers.get('x-user-id');
    if (!userId) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

    const order = await Order.findById(resolvedParams.id);
    if (!order) return NextResponse.json({ message: 'Order not found' }, { status: 404 });

    if (order.user.toString() !== userId) {
      return NextResponse.json({ message: 'Not authorized' }, { status: 403 });
    }

    if (!['pending', 'confirmed'].includes(order.orderStatus)) {
      return NextResponse.json({ message: 'Cannot cancel order at this stage' }, { status: 400 });
    }

    const body = await request.json();

    order.orderStatus = 'cancelled';
    order.cancelledAt = new Date();
    order.cancelledReason = body.reason || 'Cancelled by user';
    await order.save();

    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.product, { $inc: { sold: -item.qty } });
      await Product.updateOne(
        { _id: item.product, 'variants.size': item.size, 'variants.color': item.color },
        { $inc: { 'variants.$.stock': item.qty } }
      );
    }

    return NextResponse.json({ success: true, order });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
