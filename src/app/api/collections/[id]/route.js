import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Collection from '@/models/Collection';
import User from '@/models/User';
import { decodeToken } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function PUT(request, props) {
  try {
    const params = await props.params;
    await dbConnect();
    
    // Auth Check
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    const token = authHeader.split(' ')[1];
    const decoded = decodeToken(token);
    if (!decoded) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    const user = await User.findById(decoded.id);
    if (!user || user.role !== 'admin') return NextResponse.json({ message: 'Not authorized as an admin' }, { status: 403 });

    const { id } = params;
    const body = await request.json();

    const collection = await Collection.findByIdAndUpdate(id, body, { new: true, runValidators: true });
    
    if (!collection) {
      return NextResponse.json({ message: 'Không tìm thấy bộ sưu tập' }, { status: 404 });
    }

    return NextResponse.json({ success: true, collection });
  } catch (error) {
    return NextResponse.json({ message: error.message || 'Lỗi server' }, { status: 500 });
  }
}

export async function DELETE(request, props) {
  try {
    const params = await props.params;
    await dbConnect();
    
    // Auth Check
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    const token = authHeader.split(' ')[1];
    const decoded = decodeToken(token);
    if (!decoded) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    const user = await User.findById(decoded.id);
    if (!user || user.role !== 'admin') return NextResponse.json({ message: 'Not authorized as an admin' }, { status: 403 });

    const { id } = params;
    const collection = await Collection.findByIdAndDelete(id);

    if (!collection) {
      return NextResponse.json({ message: 'Không tìm thấy bộ sưu tập' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Đã xóa bộ sưu tập' });
  } catch (error) {
    return NextResponse.json({ message: error.message || 'Lỗi server' }, { status: 500 });
  }
}
