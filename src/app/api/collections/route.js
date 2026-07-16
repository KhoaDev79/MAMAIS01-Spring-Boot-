import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Collection from '@/models/Collection';
import User from '@/models/User';
import { decodeToken } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await dbConnect();
    const { searchParams } = new URL(request.url);
    const admin = searchParams.get('admin');

    const query = {};
    if (admin !== 'true') query.isActive = true;

    const collections = await Collection.find(query).sort({ position: 1, createdAt: -1 });

    return NextResponse.json({
      success: true,
      collections,
    });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await dbConnect();
    
    // Auth Check
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    const token = authHeader.split(' ')[1];
    const decoded = decodeToken(token);
    if (!decoded) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    const user = await User.findById(decoded.id);
    if (!user || user.role !== 'admin') return NextResponse.json({ message: 'Not authorized as an admin' }, { status: 403 });

    const body = await request.json();
    const { title, imageUrl, link, position, isActive } = body;

    if (!title || !imageUrl) {
      return NextResponse.json({ message: 'Vui lòng cung cấp tiêu đề và URL ảnh' }, { status: 400 });
    }

    const collection = await Collection.create({
      title, imageUrl, link, position, isActive: isActive !== undefined ? isActive : true
    });

    return NextResponse.json({ success: true, collection: collection.toObject() }, { status: 201 });
  } catch (error) {
    console.error('Lỗi khi tạo bộ sưu tập:', error);
    return NextResponse.json({ message: error.message || 'Lỗi server' }, { status: 500 });
  }
}
