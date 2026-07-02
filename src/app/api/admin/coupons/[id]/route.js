import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Coupon from '@/models/Coupon';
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
    const coupon = await Coupon.findByIdAndUpdate(resolvedParams.id, body, { new: true, runValidators: true });
    if (!coupon) return NextResponse.json({ message: 'Coupon not found' }, { status: 404 });
    return NextResponse.json({ success: true, coupon });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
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

    const coupon = await Coupon.findByIdAndDelete(resolvedParams.id);
    if (!coupon) return NextResponse.json({ message: 'Coupon not found' }, { status: 404 });
    return NextResponse.json({ success: true, message: 'Coupon deleted' });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
