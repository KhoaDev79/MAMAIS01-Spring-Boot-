"use client";
import { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import { createProductAPI, updateProductAPI } from '@/api/productApi';
import { CATEGORIES, GENDERS, SIZES, CONDITIONS } from '@/utils/constants';
const defaultForm = {
  name: '', description: '', price: '', originalPrice: '',
  category: 'TEES', gender: 'all', condition: CONDITIONS[0].value, position: 9999,
  isFeatured: false, isActive: true,
  tags: '', images: [],
};

/** Giá trị form khi mở modal: sửa sản phẩm có sẵn hoặc thêm mới. */
const stateFromProduct = (product) => {
  if (!product) return { form: defaultForm, variants: [], sizeGuide: [], discount: 0 };
  const orig = product.originalPrice || product.price || 0;
  const curr = product.price || 0;
  let d = 0;
  if (orig > 0 && curr < orig) {
    d = Math.round(((orig - curr) / orig) * 100);
    if (![10, 12, 15, 20, 25, 30].includes(d)) {
      d = 'custom';
    }
  }
  const validGenders = ['all', ...GENDERS.map(g => g.value)];
  return {
    discount: d,
    form: {
      name: product.name || '',
      description: product.description || '',
      price: curr,
      originalPrice: orig,
      category: CATEGORIES.some(c => c.value === product.category) ? product.category : 'TEES',
      gender: validGenders.includes(product.gender) ? product.gender : 'all',
      condition: CONDITIONS.some(c => c.value === product.condition) ? product.condition : CONDITIONS[0].value,
      position: product.position || 0,
      isFeatured: product.isFeatured || false,
      isActive: product.isActive ?? true,
      tags: product.tags?.join(', ') || '',
      images: product.images || [],
    },
    variants: (product.variants || []).map(v => ({
      ...v,
      size: SIZES.includes(v.size) ? v.size : SIZES[0]
    })),
    sizeGuide: (product.sizeGuide || []).map(sg => ({
      ...sg,
      size: SIZES.includes(sg.size) ? sg.size : SIZES[0]
    })),
  };
};

const ProductFormModal = ({ isOpen, onClose, product, onSuccess }) => {
  const isEdit = !!product;
  const [form, setForm] = useState(() => stateFromProduct(product).form);
  const [variants, setVariants] = useState(() => stateFromProduct(product).variants);
  const [sizeGuide, setSizeGuide] = useState(() => stateFromProduct(product).sizeGuide);
  const [isLoading, setIsLoading] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [discount, setDiscount] = useState(() => stateFromProduct(product).discount);

  // Mở modal / đổi sản phẩm đang sửa → nạp lại form (điều chỉnh state ngay khi render, không cần effect)
  const [prev, setPrev] = useState({ product, isOpen });
  if (prev.product !== product || prev.isOpen !== isOpen) {
    const next = stateFromProduct(product);
    setPrev({ product, isOpen });
    setForm(next.form);
    setVariants(next.variants);
    setSizeGuide(next.sizeGuide);
    setDiscount(next.discount);
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
  };

  const handlePriceChange = (e) => {
    const original = Number(e.target.value.replace(/\D/g, ''));
    setForm((f) => ({ 
      ...f, 
      originalPrice: original, 
      price: discount === 'custom' ? f.price : original - (original * (Number(discount) || 0) / 100) 
    }));
  };

  const handleDiscountChange = (e) => {
    const value = e.target.value;
    if (value === 'custom') {
      setDiscount('custom');
    } else {
      const disc = Number(value);
      setDiscount(disc);
      setForm((f) => ({ 
        ...f, 
        price: f.originalPrice - (f.originalPrice * disc / 100) 
      }));
    }
  };

  const handleSellingPriceChange = (e) => {
    const newPrice = Number(e.target.value.replace(/\D/g, ''));
    setForm((f) => ({ ...f, price: newPrice }));
    setDiscount('custom');
  };

  const handleAddImageUrl = () => {
    if (!imageUrl.trim()) return;
    setForm((f) => ({ ...f, images: [...f.images, imageUrl.trim()] }));
    setImageUrl('');
  };

  const addVariant = () => {
    setVariants((v) => [...v, { size: 'M', stock: 10 }]);
  };

  const addAllSizes = () => {
    const existingSizes = variants.map(v => v.size);
    const missingSizes = SIZES.filter(s => !existingSizes.includes(s));
    if (missingSizes.length === 0) {
      toast.success('Đã có đủ tất cả các size!');
      return;
    }
    const newVariants = missingSizes.map(size => ({ size, stock: 10 }));
    setVariants(v => [...v, ...newVariants]);
  };

  const updateVariant = (idx, field, value) => {
    setVariants((v) => v.map((item, i) => i === idx ? { ...item, [field]: value } : item));
  };

  const removeVariant = (idx) => {
    setVariants((v) => v.filter((_, i) => i !== idx));
  };

  const addSizeGuide = () => {
    setSizeGuide((v) => [...v, { size: 'M', width: '', sleeveLength: '', length: '' }]);
  };

  const addAllSizeGuide = () => {
    const existingSizes = sizeGuide.map(v => v.size);
    const missingSizes = SIZES.filter(s => !existingSizes.includes(s));
    if (missingSizes.length === 0) {
      toast.success('Đã có đủ tất cả các size!');
      return;
    }
    const newGuides = missingSizes.map(size => ({ size, width: '', sleeveLength: '', length: '' }));
    setSizeGuide(v => [...v, ...newGuides]);
  };

  const updateSizeGuide = (idx, field, value) => {
    setSizeGuide((v) => v.map((item, i) => i === idx ? { ...item, [field]: value } : item));
  };

  const removeSizeGuide = (idx) => {
    setSizeGuide((v) => v.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.price || !form.description) {
      toast.error('Vui lòng điền tên, giá và mô tả sản phẩm');
      return;
    }
    
    // Auto add the current imageUrl if the user forgot to click "Thêm"
    let finalImages = [...form.images];
    if (imageUrl.trim()) {
      finalImages.push(imageUrl.trim());
      setImageUrl('');
    }

    setIsLoading(true);
    try {
      const payload = {
        ...form,
        images: finalImages,
        price: Number(form.price),
        originalPrice: Number(form.originalPrice) || undefined,
        position: Number(form.position) || 0,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
        variants,
        sizeGuide,
      };
      if (isEdit) {
        await updateProductAPI(product._id, payload);
        toast.success('Cập nhật sản phẩm thành công!');
      } else {
        await createProductAPI(payload);
        toast.success('Tạo sản phẩm thành công!');
      }
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Thao tác thất bại');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEdit ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'} size="xl">
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Basic info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm text-gray-400 mb-2">Tên sản phẩm *</label>
            <input name="name" value={form.name} onChange={handleChange} className="input-field" placeholder="Áo Thun Basic..." />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">Giá gốc (đ) *</label>
            <input type="text" name="originalPrice" value={form.originalPrice ? new Intl.NumberFormat('vi-VN').format(form.originalPrice) : ''} onChange={handlePriceChange} className="input-field" placeholder="199.000" required />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">Giảm giá (%)</label>
            <select value={discount} onChange={handleDiscountChange} className="input-field">
              <option value={0}>Không giảm (0%)</option>
              <option value={10}>Giảm 10%</option>
              <option value={12}>Giảm 12%</option>
              <option value={15}>Giảm 15%</option>
              <option value={20}>Giảm 20%</option>
              <option value={25}>Giảm 25%</option>
              <option value={30}>Giảm 30%</option>
              <option value="custom">Tùy chỉnh</option>
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">Giá bán (đ)</label>
            <input type="text" name="price" value={form.price ? new Intl.NumberFormat('vi-VN').format(form.price) : ''} onChange={handleSellingPriceChange} className="input-field" placeholder="Nhập giá bán" required />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm text-gray-400 mb-2">Mô tả *</label>
            <textarea name="description" value={form.description} onChange={handleChange} rows={4} className="input-field resize-none" placeholder="Mô tả chi tiết sản phẩm..." />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">Danh mục (Category)</label>
            <select name="category" value={form.category} onChange={handleChange} className="input-field">
              {CATEGORIES.map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">Giới tính (Gender)</label>
            <select name="gender" value={form.gender} onChange={handleChange} className="input-field">
              <option value="all">All (Men/Women/Unisex)</option>
              {GENDERS.map(g => (
                <option key={g.value} value={g.value}>{g.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">Loại hàng (Pick/Sẵn)</label>
            <select 
              value={form.condition === 'Hàng pick store (new)' ? 'pick' : 'ready'} 
              onChange={(e) => {
                if (e.target.value === 'pick') {
                  handleChange({ target: { name: 'condition', value: 'Hàng pick store (new)' } });
                } else {
                  handleChange({ target: { name: 'condition', value: 'New 100% (còn nguyên tag)' } });
                }
              }} 
              className="input-field"
            >
              <option value="ready">Hàng có sẵn</option>
              <option value="pick">Hàng Pick Store</option>
            </select>
          </div>
          {form.condition !== 'Hàng pick store (new)' && (
            <div>
              <label className="block text-sm text-gray-400 mb-2">Tình trạng chi tiết</label>
              <select name="condition" value={form.condition} onChange={handleChange} className="input-field">
                {CONDITIONS.filter(c => c.value !== 'Hàng pick store (new)').map(c => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
          )}

          <div className="sm:col-span-2 flex items-center gap-6 pt-2">
            <div className="flex items-center gap-2">
              <input type="checkbox" name="isFeatured" id="isFeatured" checked={form.isFeatured} onChange={handleChange} className="w-4 h-4 accent-primary-500" />
              <label htmlFor="isFeatured" className="text-sm text-gray-300">Sản phẩm nổi bật</label>
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" name="isActive" id="isActive" checked={form.isActive} onChange={handleChange} className="w-4 h-4 accent-primary-500" />
              <label htmlFor="isActive" className="text-sm text-gray-300">Đang bán (Hiển thị trên shop)</label>
            </div>
          </div>
        </div>

        {/* Images */}
        <div>
          <label className="block text-sm text-gray-400 mb-2">Hình ảnh</label>
          <div className="flex flex-wrap gap-3 mb-3">
            {form.images.map((url, i) => (
              <div key={i} className="relative group">
                <img src={url} alt="" className="w-20 h-20 rounded-xl object-cover" />
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, images: f.images.filter((_, j) => j !== i) }))}
                  className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 rounded-full text-white text-xs hidden group-hover:flex items-center justify-center"
                >✕</button>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input 
              type="text" 
              value={imageUrl} 
              onChange={(e) => setImageUrl(e.target.value)} 
              className="input-field flex-1" 
              placeholder="Nhập link ảnh (URL)..." 
            />
            <Button type="button" onClick={handleAddImageUrl} variant="secondary">Thêm</Button>
          </div>
        </div>

        {/* Variants */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="text-sm text-gray-400">Biến thể (Size/Kho)</label>
            <div className="flex gap-2">
              <Button type="button" onClick={addAllSizes} variant="secondary" size="xs">Thêm Full Size</Button>
              <Button type="button" onClick={addVariant} variant="ghost" size="xs">+ Thêm lẻ</Button>
            </div>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {variants.map((v, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2 p-3 bg-gray-50 border border-gray-200 rounded-xl items-center">
                <select value={v.size} onChange={(e) => updateVariant(i, 'size', e.target.value)} className="input-field text-xs py-1.5">
                  {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <div className="flex items-center border border-[#E5E5E5] rounded-md bg-white overflow-hidden">
                  <button type="button" onClick={() => updateVariant(i, 'stock', Math.max(0, v.stock - 1))} className="px-3 py-1.5 text-[#111] bg-gray-50 hover:bg-gray-100 border-r border-[#E5E5E5] transition-colors">-</button>
                  <input type="number" value={v.stock} onChange={(e) => updateVariant(i, 'stock', Math.max(0, Number(e.target.value)))} className="w-full text-center text-xs py-1.5 focus:outline-none min-w-[40px]" placeholder="Kho" min="0" />
                  <button type="button" onClick={() => updateVariant(i, 'stock', v.stock + 1)} className="px-3 py-1.5 text-[#111] bg-gray-50 hover:bg-gray-100 border-l border-[#E5E5E5] transition-colors">+</button>
                </div>
                <button type="button" onClick={() => removeVariant(i)} className="text-red-400 hover:text-red-300 text-sm px-2">✕</button>
              </div>
            ))}
          </div>
        </div>

        {/* Size Guide */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="text-sm text-gray-400">Bảng số đo (Size Guide)</label>
            <div className="flex gap-2">
              <Button type="button" onClick={addAllSizeGuide} variant="secondary" size="xs">Thêm Full Size</Button>
              <Button type="button" onClick={addSizeGuide} variant="ghost" size="xs">+ Thêm lẻ</Button>
            </div>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {sizeGuide.map((sg, i) => (
              <div key={i} className="grid grid-cols-[auto_1fr_1fr_1fr_auto] gap-2 p-3 bg-gray-50 border border-gray-200 rounded-xl items-center">
                <select value={sg.size} onChange={(e) => updateSizeGuide(i, 'size', e.target.value)} className="input-field text-xs py-1.5 w-16">
                  {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <div className="relative">
                  <input type="text" value={sg.width} onChange={(e) => updateSizeGuide(i, 'width', e.target.value)} className="input-field text-xs py-1.5 pr-7" placeholder="Width" />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 pointer-events-none">cm</span>
                </div>
                <div className="relative">
                  <input type="text" value={sg.sleeveLength} onChange={(e) => updateSizeGuide(i, 'sleeveLength', e.target.value)} className="input-field text-xs py-1.5 pr-7" placeholder="Sleeve" />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 pointer-events-none">cm</span>
                </div>
                <div className="relative">
                  <input type="text" value={sg.length} onChange={(e) => updateSizeGuide(i, 'length', e.target.value)} className="input-field text-xs py-1.5 pr-7" placeholder="Length" />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 pointer-events-none">cm</span>
                </div>
                <button type="button" onClick={() => removeSizeGuide(i)} className="text-red-400 hover:text-red-300 text-sm px-2">✕</button>
              </div>
            ))}
          </div>
        </div>

        {/* Submit */}
        <div className="flex gap-3 pt-2">
          <Button type="submit" isLoading={isLoading} className="flex-1">
            {isEdit ? 'Cập nhật' : 'Tạo sản phẩm'}
          </Button>
          <Button type="button" onClick={onClose} variant="ghost">Hủy</Button>
        </div>
      </form>
    </Modal>
  );
};

export default ProductFormModal;
