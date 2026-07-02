import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';

export async function GET(request) {
  try {
    await dbConnect();
    const userId = request.headers.get('x-user-id');
    
    if (!userId) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const user = await User.findById(userId).populate('wishlist', 'name slug images price');
    if (!user) {
      return NextResponse.json({ message: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, user });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    await dbConnect();
    const userId = request.headers.get('x-user-id');
    if (!userId) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { name, phone, avatar, addresses } = body;

    const user = await User.findByIdAndUpdate(
      userId,
      { name, phone, avatar, addresses },
      { new: true, runValidators: true }
    ).populate('wishlist', 'name slug images price');

    return NextResponse.json({ success: true, user });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
