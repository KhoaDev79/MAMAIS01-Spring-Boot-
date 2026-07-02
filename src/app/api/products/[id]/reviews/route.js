import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Product from '@/models/Product';
import User from '@/models/User';
import { decodeToken } from '@/lib/auth';

export async function POST(request, { params }) {
  try {
    const resolvedParams = await params;
    await dbConnect();
    
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    const token = authHeader.split(' ')[1];
    const decoded = decodeToken(token);
    if (!decoded) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    const user = await User.findById(decoded.id);
    if (!user) return NextResponse.json({ message: 'User not found' }, { status: 404 });

    const body = await request.json();
    const { rating, comment } = body;
    
    const product = await Product.findById(resolvedParams.id);
    if (!product) return NextResponse.json({ message: 'Product not found' }, { status: 404 });

    const alreadyReviewed = product.reviews.find(
      (r) => r.user.toString() === user._id.toString()
    );
    if (alreadyReviewed) {
      return NextResponse.json({ message: 'You have already reviewed this product' }, { status: 400 });
    }

    product.reviews.push({ user: user._id, name: user.name, rating: Number(rating), comment });
    product.numReviews = product.reviews.length;
    product.rating = product.reviews.reduce((acc, r) => acc + r.rating, 0) / product.reviews.length;
    await product.save();

    return NextResponse.json({ success: true, message: 'Review added' }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
