import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';

export async function PUT(request, { params }) {
  try {
    const resolvedParams = await params;
    await dbConnect();
    const currentUserId = request.headers.get('x-user-id');
    if (!currentUserId) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

    const reqUser = await User.findById(currentUserId);
    if (!reqUser || reqUser.role !== 'admin') {
      return NextResponse.json({ message: 'Not authorized as an admin' }, { status: 403 });
    }

    const targetUserId = resolvedParams.id;
    const user = await User.findById(targetUserId);
    
    if (!user) {
      return NextResponse.json({ message: 'User not found' }, { status: 404 });
    }
    
    if (user.role === 'admin') {
      return NextResponse.json({ message: 'Cannot deactivate admin accounts' }, { status: 400 });
    }

    user.isActive = !user.isActive;
    await user.save();

    return NextResponse.json({ 
      success: true, 
      isActive: user.isActive, 
      message: `User ${user.isActive ? 'activated' : 'deactivated'}` 
    });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
