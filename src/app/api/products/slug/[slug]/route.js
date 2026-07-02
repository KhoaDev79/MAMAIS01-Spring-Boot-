import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Product from '@/models/Product';

export async function GET(request, { params }) {
  try {
    await dbConnect();
    const product = await Product.findOne({ slug: params.slug, isActive: true }).populate(
      'reviews.user',
      'name avatar'
    );
    if (!product) return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    return NextResponse.json({ success: true, product });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
