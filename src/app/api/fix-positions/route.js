import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Product from '@/models/Product';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await dbConnect();
    const result = await Product.updateMany(
      { $or: [ { position: { $exists: false } }, { position: 0 } ] },
      { $set: { position: 9999 } }
    );
    return NextResponse.json({ success: true, updated: result.modifiedCount });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
