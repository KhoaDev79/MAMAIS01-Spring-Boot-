import mongoose from 'mongoose';

const collectionSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Collection title is required'], trim: true },
    imageUrl: { type: String, required: [true, 'Image URL is required'] },
    link: { type: String, default: '/shop' },
    position: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const Collection = mongoose.models.Collection || mongoose.model('Collection', collectionSchema);
export default Collection;
