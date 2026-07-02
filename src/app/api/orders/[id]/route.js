import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Order from '@/models/Order';
import User from '@/models/User';

export async function GET(request, { params }) {
  try {
    const resolvedParams = await params;
    await dbConnect();
    const userId = request.headers.get('x-user-id');
    if (!userId) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

    const order = await Order.findById(resolvedParams.id).populate('user', 'name email');
    if (!order) return NextResponse.json({ message: 'Order not found' }, { status: 404 });

    const user = await User.findById(userId);

    // Ensure order belongs to user or user is admin
    if (order.user._id.toString() !== userId && user?.role !== 'admin') {
      return NextResponse.json({ message: 'Not authorized' }, { status: 403 });
    }

    return NextResponse.json({ success: true, order });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
