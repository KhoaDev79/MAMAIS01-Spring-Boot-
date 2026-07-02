import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';
import { generateToken } from '@/lib/auth';

export async function PUT(request) {
  try {
    await dbConnect();
    const userId = request.headers.get('x-user-id');
    if (!userId) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const { currentPassword, newPassword } = body;

    const user = await User.findById(userId).select('+password');
    if (!user) return NextResponse.json({ message: 'User not found' }, { status: 404 });

    if (!(await user.comparePassword(currentPassword))) {
      return NextResponse.json({ message: 'Current password is incorrect' }, { status: 400 });
    }

    user.password = newPassword;
    await user.save();

    const token = generateToken(user._id);
    return NextResponse.json({ success: true, token, message: 'Password changed successfully' });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
