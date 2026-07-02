import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Product from '@/models/Product';

export async function GET() {
  try {
    await dbConnect();
    const products = await Product.find({ isFeatured: true, isActive: true })
      .sort({ sold: -1 })
      .limit(8);
    return NextResponse.json({ success: true, products });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
