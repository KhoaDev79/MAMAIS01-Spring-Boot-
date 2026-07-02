import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Order from '@/models/Order';
import User from '@/models/User';
import { decodeToken } from '@/lib/auth';

export async function GET(request) {
  try {
    await dbConnect();

    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    const token = authHeader.split(' ')[1];
    const decoded = decodeToken(token);
    if (!decoded) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    const user = await User.findById(decoded.id);
    if (!user || user.role !== 'admin') return NextResponse.json({ message: 'Not authorized as an admin' }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const days = parseInt(searchParams.get('days')) || 30;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const [revenueByDay, topProducts, ordersByStatus] = await Promise.all([
      Order.aggregate([
        { $match: { createdAt: { $gte: startDate }, orderStatus: { $ne: 'cancelled' } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            revenue: { $sum: '$totalPrice' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Order.aggregate([
        { $match: { orderStatus: 'completed' } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.product',
            name: { $first: '$items.name' },
            image: { $first: '$items.image' },
            totalSold: { $sum: '$items.qty' },
            totalRevenue: { $sum: { $multiply: ['$items.price', '$items.qty'] } },
          },
        },
        { $sort: { totalSold: -1 } },
        { $limit: 10 },
      ]),
      Order.aggregate([
        { $group: { _id: '$orderStatus', count: { $sum: 1 } } },
      ]),
    ]);

    return NextResponse.json({ success: true, revenueByDay, topProducts, ordersByStatus });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
