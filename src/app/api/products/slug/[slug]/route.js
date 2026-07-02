import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/dbConnect';
import Product from '@/models/Product';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  try {
    await dbConnect();
    const resolvedParams = await params;
    const slug = resolvedParams.slug;
    
    // Support finding by either slug or _id (if slug is missing/ObjectId)
    const query = {
      $or: [{ slug: slug }],
      isActive: true,
    };
    
    if (mongoose.Types.ObjectId.isValid(slug)) {
      query.$or.push({ _id: slug });
    }

    const product = await Product.findOne(query).populate(
      'reviews.user',
      'name avatar'
    );
    
    if (!product) return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    return NextResponse.json({ success: true, product });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
