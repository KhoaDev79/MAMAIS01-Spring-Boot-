import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';

export async function POST(request, { params }) {
  try {
    const resolvedParams = await params;
    await dbConnect();
    const userId = request.headers.get('x-user-id');
    if (!userId) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

    const productId = resolvedParams.productId;
    const user = await User.findById(userId);
    
    if (!user) return NextResponse.json({ message: 'User not found' }, { status: 404 });

    const idx = user.wishlist.indexOf(productId);
    if (idx === -1) {
      user.wishlist.push(productId);
    } else {
      user.wishlist.splice(idx, 1);
    }
    await user.save();

    return NextResponse.json({ success: true, wishlist: user.wishlist });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
