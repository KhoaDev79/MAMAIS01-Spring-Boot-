"use client";
import { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import { createProductAPI, updateProductAPI } from '@/api/productApi';
import { CATEGORIES, GENDERS, SIZES } from '@/utils/constants';
import ImageUploader from '@/components/admin/components/ImageUploader';
import { useCollections } from '@/lib/collections';
import FieldError from '@/components/ui/FieldError';
import useFieldErrors from '@/hooks/useFieldErrors';

/** Biến thể duy nhất của sản phẩm không chia size (khớp Product.ONE_SIZE ở backend). */
const ONE_SIZE = 'ONE SIZE';
/** Danh mục mặc định không chia size (admin vẫn bật lại được, vd nón có size). */
const NO_SIZE_CATEGORIES = ['ACCESSORIES'];
const defaultForm = {
  name: '', description: '', price: '', originalPrice: '',
  category: 'TEES', gender: 'all', position: 9999,
  isFeatured: false, isActive: true,
  tags: '', images: [],
  hasSizes: true, collectionIds: [],
};

/** Giá trị form khi mở modal: sửa sản phẩm có sẵn hoặc thêm mới. */
const stateFromProduct = (product) => {
  if (!product) return { form: defaultForm, variants: [], sizeGuide: [], discount: 0, oneStock: 0 };
  const hasSizes = product.hasSizes ?? true;
  const allStock = (product.variants || []).reduce((n, v) => n + (Number(v.stock) || 0), 0);
  const one = (product.variants || []).find((v) => v.size === ONE_SIZE);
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
    oneStock: one ? Number(one.stock) || 0 : allStock,
    form: {
      name: product.name || '',
      description: product.description || '',
      price: curr,
      originalPrice: orig,
      category: CATEGORIES.some(c => c.value === product.category) ? product.category : 'TEES',
      gender: validGenders.includes(product.gender) ? product.gender : 'all',
      position: product.position || 0,
      isFeatured: product.isFeatured || false,
      isActive: product.isActive ?? true,
      tags: product.tags?.join(', ') || '',
      images: product.images || [],
      hasSizes,
      collectionIds: product.collectionIds || [],
    },
    variants: (product.variants || []).filter(v => v.size !== ONE_SIZE).map(v => ({
      ...v,
      size: SIZES.includes(v.size) ? v.size : SIZES[0],
      // Tồn kho lúc mở form: server chỉ áp phần chênh lệch admin sửa → hàng bán ra trong lúc mở form không bị ghi đè
      baseStock: Number(v.stock) || 0,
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
  const [discount, setDiscount] = useState(() => stateFromProduct(product).discount);
  const [oneStock, setOneStock] = useState(() => stateFromProduct(product).oneStock); // tồn kho khi không chia size
  // Tồn kho ONE SIZE lúc mở form (undefined nếu trước đó sản phẩm chia size) → server chỉ áp phần chênh lệch
  const oneBaseStock = (product?.variants || []).find((v) => v.size === ONE_SIZE)?.stock;
  const collections = useCollections();
  const fe = useFieldErrors('product-form'); // lỗi từng ô: khung đỏ + focus ô sai đầu tiên

  // Mở modal / đổi sản phẩm đang sửa → nạp lại form (điều chỉnh state ngay khi render, không cần effect)
  const [prev, setPrev] = useState({ product, isOpen });
  if (prev.product !== product || prev.isOpen !== isOpen) {
    const next = stateFromProduct(product);
    setPrev({ product, isOpen });
    setForm(next.form);
    setVariants(next.variants);
    setSizeGuide(next.sizeGuide);
    setDiscount(next.discount);
    setOneStock(next.oneStock);
    fe.reset();
  }

  // Chọn danh mục phụ kiện → mặc định không chia size (vẫn bật lại được); danh mục khác → có size
  const handleCategoryChange = (e) => {
    const category = e.target.value;
    setForm((f) => ({ ...f, category, hasSizes: !NO_SIZE_CATEGORIES.includes(category) }));
  };

  const toggleCollection = (id) => setForm((f) => ({
    ...f,
    collectionIds: f.collectionIds.includes(id) ? f.collectionIds.filter((x) => x !== id) : [...f.collectionIds, id],
  }));

  const handleChange = (e) => {
    fe.clear(e.target.name);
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
    setVariants((v) => v.map((item, i) => {
      if (i !== idx) return item;
      const next = { ...item, [field]: value };
      if (field === 'size') delete next.baseStock; // đổi sang size khác → số admin nhập là tồn kho tuyệt đối
      return next;
    }));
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
    const ok = fe.show({
      name: form.name.trim() ? '' : 'Vui lòng nhập tên sản phẩm',
      originalPrice: form.originalPrice ? '' : 'Vui lòng nhập giá gốc',
      price: !form.price ? 'Vui lòng nhập giá bán'
        : form.originalPrice && Number(form.price) > Number(form.originalPrice) ? 'Giá bán không được cao hơn giá gốc' : '',
      description: form.description.trim() ? '' : 'Vui lòng nhập mô tả sản phẩm',
    });
    if (!ok) return;
    
    const finalImages = [...form.images];

    setIsLoading(true);
    try {
      const payload = {
        ...form,
        images: finalImages,
        price: Number(form.price),
        originalPrice: Number(form.originalPrice) || undefined,
        position: Number(form.position) || 0,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
        // Không chia size: 1 biến thể ONE SIZE, khách chỉ chọn số lượng
        variants: form.hasSizes ? variants : [{ size: ONE_SIZE, stock: Math.max(0, Number(oneStock) || 0), baseStock: oneBaseStock }],
        sizeGuide: form.hasSizes ? sizeGuide : [],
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
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Basic info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm text-gray-400 mb-2" htmlFor={fe.idOf('name')}>Tên sản phẩm *</label>
            <input {...fe.field('name')} name="name" value={form.name} onChange={handleChange} className="input-field" placeholder="Áo Thun Basic..." />
            <FieldError id={fe.errorId('name')}>{fe.errors.name}</FieldError>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">Giá gốc (đ) *</label>
            <input {...fe.field('originalPrice')} type="text" inputMode="numeric" name="originalPrice" value={form.originalPrice ? new Intl.NumberFormat('vi-VN').format(form.originalPrice) : ''} onChange={(e) => { fe.clear('originalPrice'); fe.clear('price'); handlePriceChange(e); }} className="input-field" placeholder="199.000" />
            <FieldError id={fe.errorId('originalPrice')}>{fe.errors.originalPrice}</FieldError>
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
            <input {...fe.field('price')} type="text" inputMode="numeric" name="price" value={form.price ? new Intl.NumberFormat('vi-VN').format(form.price) : ''} onChange={(e) => { fe.clear('price'); handleSellingPriceChange(e); }} className="input-field" placeholder="Nhập giá bán" />
            <FieldError id={fe.errorId('price')}>{fe.errors.price}</FieldError>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm text-gray-400 mb-2">Mô tả *</label>
            <textarea {...fe.field('description')} name="description" value={form.description} onChange={handleChange} rows={4} className="input-field resize-none" placeholder="Mô tả chi tiết sản phẩm..." />
            <FieldError id={fe.errorId('description')}>{fe.errors.description}</FieldError>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">Danh mục (Category)</label>
            <select name="category" value={form.category} onChange={handleCategoryChange} className="input-field">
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

        {/* Images: tải thẳng lên Cloudinary (kéo thả / chọn nhiều ảnh), ảnh đầu tiên là ảnh bìa */}
        <ImageUploader
          label="Hình ảnh"
          multiple
          folder="products"
          aspect="aspect-[4/5]"
          value={form.images}
          onChange={(images) => setForm((f) => ({ ...f, images }))}
        />

        {/* Bộ sưu tập: khách bấm vào bộ sưu tập sẽ thấy các sản phẩm được gắn ở đây */}
        <div>
          <label className="block text-sm text-gray-400 mb-2">Thuộc bộ sưu tập (Collection)</label>
          {collections.length === 0 ? (
            <p className="text-xs text-gray-400">Chưa có bộ sưu tập nào — tạo ở trang Collections.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {collections.map((c) => {
                const on = form.collectionIds.includes(c._id);
                return (
                  <button key={c._id} type="button" onClick={() => toggleCollection(c._id)} aria-pressed={on}
                    className={`h-8 px-3 rounded-full border text-xs transition-colors ${on ? 'bg-[#111] border-[#111] text-white' : 'border-[#D4D4D4] text-[#111] hover:border-[#111]'}`}>
                    {on ? '✓ ' : ''}{c.title}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Có chia size không (phụ kiện mặc định không; nón có size thì bật lên) */}
        <label className="flex items-start gap-3 p-3 rounded-xl border border-gray-200 bg-gray-50 cursor-pointer">
          <input type="checkbox" checked={form.hasSizes} onChange={(e) => setForm((f) => ({ ...f, hasSizes: e.target.checked }))}
            className="mt-0.5 w-4 h-4 accent-primary-500" />
          <span>
            <span className="block text-sm text-[#111]">Sản phẩm có chia size</span>
            <span className="block text-xs text-gray-500 mt-0.5">
              {form.hasSizes
                ? 'Khách phải chọn size khi mua. Nhập tồn kho theo từng size bên dưới.'
                : 'Ẩn ô chọn size ở cửa hàng — khách chỉ chọn số lượng. Chỉ cần nhập 1 số tồn kho.'}
            </span>
          </span>
        </label>

        {form.hasSizes ? (
          <>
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
          </>
        ) : (
          <div>
            <label className="block text-sm text-gray-400 mb-2">Tồn kho</label>
            <div className="flex items-center w-48 border border-[#E5E5E5] rounded-md bg-white overflow-hidden">
              <button type="button" onClick={() => setOneStock((n) => Math.max(0, Number(n) - 1))} className="px-3 py-2 text-[#111] bg-gray-50 hover:bg-gray-100 border-r border-[#E5E5E5]">-</button>
              <input type="number" min="0" value={oneStock} onChange={(e) => setOneStock(Math.max(0, Number(e.target.value)))}
                className="w-full text-center text-sm py-2 focus:outline-none" aria-label="Tồn kho" />
              <button type="button" onClick={() => setOneStock((n) => Number(n) + 1)} className="px-3 py-2 text-[#111] bg-gray-50 hover:bg-gray-100 border-l border-[#E5E5E5]">+</button>
            </div>
          </div>
        )}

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
