import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true },
  },
  { timestamps: true }
);

const variantSchema = new mongoose.Schema({
  size: { type: String, required: true },   // e.g. "S", "M", "L", "XL"
  color: { type: String, required: true },  // e.g. "#000000" or "black"
  colorName: { type: String, required: true },
  stock: { type: Number, required: true, default: 0 },
  sku: String,
});

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Product name is required'], trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, required: [true, 'Description is required'] },
    price: { type: Number, required: [true, 'Price is required'], min: 0 },
    originalPrice: { type: Number, min: 0 },
    images: [{ type: String }],
    category: {
      type: String,
      required: true,
      enum: ['TEES', 'SHORTS', 'SHIRTS', 'PANTS', 'HOODIES', 'SWEATERS', 'OUTERWEAR', 'ACCESSORIES'],
    },
    gender: { type: String, enum: ['nam', 'nu', 'unisex', 'all'], default: 'all' },
    condition: { 
      type: String, 
      enum: ['New 100% (còn nguyên tag)', 'like new 99% (mặc lướt, như mới)', 'độ mới>90% (đồ dùng ít, còn rất tốt)', 'Hàng pick store (new)'],
    },
    position: { type: Number, default: 9999 },
    variants: [variantSchema],
    tags: [{ type: String }],
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    sizeGuide: [{
      size: String,
      width: String,
      sleeveLength: String,
      length: String
    }],
    reviews: [reviewSchema],
    rating: { type: Number, default: 0 },
    numReviews: { type: Number, default: 0 },
    sold: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Auto-generate slug from name if not provided
productSchema.pre('validate', function (next) {
  if (this.isModified('name') && !this.slug) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-');
  }
  next();
});

const Product = mongoose.models.Product || mongoose.model('Product', productSchema);
export default Product;
