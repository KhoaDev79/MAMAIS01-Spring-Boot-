import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Product from '@/models/Product';
import User from '@/models/User';
import { decodeToken } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await dbConnect();
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const category = searchParams.get('category');
    const gender = searchParams.get('gender');
    const condition = searchParams.get('condition');
    const availability = searchParams.get('availability');
    const minPrice = searchParams.get('minPrice');
    const maxPrice = searchParams.get('maxPrice');
    const sizes = searchParams.get('sizes');
    const colors = searchParams.get('colors');
    const sort = searchParams.get('sort') || 'position';
    const order = searchParams.get('order') || 'asc';
    const page = parseInt(searchParams.get('page')) || 1;
    const limit = parseInt(searchParams.get('limit')) || 12;
    const featured = searchParams.get('featured');
    const admin = searchParams.get('admin');

    const query = {};
    if (admin !== 'true') query.isActive = true;

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } },
      ];
    }
    if (category) {
      const catArr = category.split(',');
      query.category = { $in: catArr };
    }
    if (gender) query.gender = { $in: [gender, 'all'] };
    if (condition) {
      const condArr = condition.split(',');
      query.condition = { $in: condArr };
    }
    if (availability) {
      const availArr = availability.split(',');
      if (availArr.includes('in-stock') && !availArr.includes('out-of-stock')) {
        query['variants.stock'] = { $gt: 0 };
      } else if (availArr.includes('out-of-stock') && !availArr.includes('in-stock')) {
        query['variants.stock'] = { $not: { $gt: 0 } };
      }
    }
    if (featured === 'true') query.isFeatured = true;
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }
    if (sizes) {
      const sizeArr = sizes.split(',');
      query['variants.size'] = { $in: sizeArr };
    }
    if (colors) {
      const colorArr = colors.split(',');
      query['variants.colorName'] = { $in: colorArr };
    }

    const sortObj = sort === 'position' 
      ? { position: order === 'asc' ? 1 : -1, createdAt: -1 }
      : { [sort]: order === 'asc' ? 1 : -1 };
    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      Product.find(query).sort(sortObj).skip(skip).limit(limit),
      Product.countDocuments(query),
    ]);

    return NextResponse.json({
      success: true,
      products,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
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
    const { name, description, price, originalPrice, category, gender, condition, position, variants, tags, isFeatured, isActive, images, sizeGuide } = body;

    if (!name || price === undefined || !description) {
      return NextResponse.json({ message: 'Vui lòng cung cấp tên, giá và mô tả sản phẩm' }, { status: 400 });
    }

    const slug = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-') + '-' + Date.now();

    const product = await Product.create({
      name, slug, description, price, originalPrice, category, gender, condition, position,
      variants: variants || [], sizeGuide: sizeGuide || [], tags: tags || [], images: images || [],
      isFeatured: isFeatured || false, isActive: isActive !== undefined ? isActive : true,
    });

    return NextResponse.json({ success: true, product: product.toObject() }, { status: 201 });
  } catch (error) {
    console.error('Lỗi khi tạo sản phẩm:', error);
    return NextResponse.json({ message: error.message || 'Lỗi server' }, { status: 500 });
  }
}
