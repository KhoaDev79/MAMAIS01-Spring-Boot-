import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';
import { generateToken } from '@/lib/auth';
import crypto from 'crypto';

export async function POST(request) {
  try {
    await dbConnect();
    const body = await request.json();
    const { accessToken } = body;

    if (!accessToken) {
      return NextResponse.json({ message: 'No access token provided' }, { status: 400 });
    }

    let userInfo;
    const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    
    if (!response.ok) {
      return NextResponse.json({ message: 'Invalid Google access token' }, { status: 401 });
    }
    
    userInfo = await response.json();
    const { sub: googleId, email, name, picture } = userInfo;

    let user = await User.findOne({ email });

    if (user) {
      if (!user.googleId) {
        user.googleId = googleId;
        if (user.authProvider === 'local') {
          user.authProvider = 'google';
        }
        await user.save();
      }
    } else {
      const randomPassword = crypto.randomBytes(16).toString('hex');
      user = await User.create({
        name,
        email,
        password: randomPassword,
        googleId,
        authProvider: 'google',
        avatar: picture,
      });
    }

    if (!user.isActive) {
      return NextResponse.json({ message: 'Account has been deactivated. Please contact support.' }, { status: 403 });
    }

    const token = generateToken(user._id);

    return NextResponse.json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        wishlist: user.wishlist,
      },
    });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
