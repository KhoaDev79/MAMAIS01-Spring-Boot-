import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Product from '@/models/Product';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  try {
    const resolvedParams = await params;
    await dbConnect();
    const product = await Product.findById(resolvedParams.id);
    if (!product) return NextResponse.json({ message: 'Product not found' }, { status: 404 });

    const related = await Product.find({
      _id: { $ne: product._id },
      category: product.category,
      isActive: true,
    })
      .limit(8)
      .sort({ rating: -1 });

    return NextResponse.json({ success: true, products: related });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
