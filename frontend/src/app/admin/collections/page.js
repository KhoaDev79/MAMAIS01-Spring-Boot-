"use client";
import { useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { getCollectionsAPI, createCollectionAPI, updateCollectionAPI, deleteCollectionAPI } from '@/api/collectionApi';
import Spinner from '@/components/ui/Spinner';
import { useAsyncData } from '@/hooks/useAsyncData';
import ImageUploader from '@/components/admin/components/ImageUploader';
import FieldError from '@/components/ui/FieldError';
import useFieldErrors from '@/hooks/useFieldErrors';
import SiteImage from '@/components/ui/SiteImage';

export default function CollectionsAdminPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [link, setLink] = useState('/shop');
  const [position, setPosition] = useState(0);
  const fe = useFieldErrors('collection'); // lỗi từng ô: khung đỏ + focus ô sai


  const loadCollections = useCallback(
    () => getCollectionsAPI({ admin: true })
      .then(({ data }) => data.collections || [])
      .catch((error) => { toast.error('Lỗi khi tải danh sách bộ sưu tập'); throw error; }),
    []
  );
  const { data, isLoading: isFetching, reload: fetchCollections } = useAsyncData(loadCollections);
  const collections = data ?? [];
  const isLoading = isFetching && data === undefined; // chỉ hiện spinner ở lần tải đầu (giống trước)

  const handleSubmit = async (e) => {
    e.preventDefault();
    const ok = fe.show({
      title: title.trim() ? '' : 'Vui lòng nhập tiêu đề',
      image: imageUrl ? '' : 'Vui lòng tải ảnh album lên',
    });
    if (!ok) return;

    setIsSubmitting(true);
    try {
      if (editingId) {
        await updateCollectionAPI(editingId, { title, imageUrl, link, position: Number(position) });
        toast.success('Cập nhật bộ sưu tập thành công');
      } else {
        await createCollectionAPI({ title, imageUrl, link, position: Number(position) });
        toast.success('Thêm bộ sưu tập thành công');
      }
      resetForm();
      fetchCollections();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Lỗi khi lưu bộ sưu tập');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item._id);
    setTitle(item.title);
    setImageUrl(item.imageUrl);
    setLink(item.link || '/shop');
    setPosition(item.position || 0);
  };

  const resetForm = () => {
    fe.reset();
    setEditingId(null);
    setTitle('');
    setImageUrl('');
    setLink('/shop');
    setPosition(0);
  };

  const handleDelete = async (id) => {
    if (!confirm('Bạn có chắc chắn muốn xóa bộ sưu tập này?')) return;
    try {
      await deleteCollectionAPI(id);
      toast.success('Xóa bộ sưu tập thành công');
      fetchCollections();
    } catch (error) {
      toast.error('Lỗi khi xóa bộ sưu tập');
    }
  };

  if (isLoading) return <div className="p-8 flex justify-center"><Spinner /></div>;

  return (
    <div className="p-4 sm:p-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-normal uppercase">Collections</h1>
          <p className="text-sm text-gray-500 mt-1">Manage your homepage collections</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form Add New */}
        <div className="lg:col-span-1">
          <div className="bg-white p-6" style={{ border: '1px solid #E5E5E5' }}>
            <h2 className="text-lg font-bold mb-4 uppercase tracking-normal">
              {editingId ? 'Sửa Bộ Sưu Tập' : 'Thêm Bộ Sưu Tập Mới'}
            </h2>
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-normal mb-1" htmlFor={fe.idOf('title')}>Tiêu đề *</label>
                <input
                  {...fe.field('title')}
                  type="text"
                  value={title}
                  onChange={(e) => { setTitle(e.target.value); fe.clear('title'); }}
                  className="w-full border border-gray-300 p-2 text-sm focus:outline-none focus:border-black transition-colors"
                  placeholder="VD: Mùa Hè 2026"
                />
                <FieldError id={fe.errorId('title')}>{fe.errors.title}</FieldError>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-normal mb-1">Ảnh album *</label>
                {/* Tải thẳng lên Cloudinary, không cần dán URL */}
                {/* tabIndex -1: chưa có ảnh mà bấm lưu → focus + cuộn tới khung ảnh (viền đỏ) */}
                <div id={fe.idOf('image')} tabIndex={-1} aria-invalid={fe.errors.image ? true : undefined} aria-describedby={fe.errors.image ? fe.errorId('image') : undefined}
                  className={`outline-none ${fe.errors.image ? 'ring-2 ring-[#DC2626]/70 ring-offset-2' : ''}`}>
                  <ImageUploader folder="collections" aspect="aspect-[4/5]" value={imageUrl} onChange={(url) => { setImageUrl(url); fe.clear('image'); }} />
                </div>
                <FieldError id={fe.errorId('image')}>{fe.errors.image}</FieldError>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-normal mb-1">Đường dẫn Link</label>
                <input
                  type="text"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  className="w-full border border-gray-300 p-2 text-sm focus:outline-none focus:border-black transition-colors"
                  placeholder="/shop"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-normal mb-1">Vị trí (sắp xếp)</label>
                <input
                  type="number"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  className="w-full border border-gray-300 p-2 text-sm focus:outline-none focus:border-black transition-colors"
                />
              </div>
              
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 bg-black text-white text-xs font-bold uppercase tracking-normal py-3 hover:bg-gray-800 transition-colors disabled:bg-gray-400"
                >
                  {isSubmitting ? 'Đang lưu...' : (editingId ? 'Cập Nhật' : 'Thêm Mới')}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="flex-1 bg-gray-200 text-black text-xs font-bold uppercase tracking-normal py-3 hover:bg-gray-300 transition-colors"
                  >
                    Hủy
                  </button>
                )}
              </div>
            </form>

          </div>
        </div>

        {/* List Collections */}
        <div className="lg:col-span-2">
          <div className="bg-white" style={{ border: '1px solid #E5E5E5' }}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-[#F5F5F5] text-[10px] uppercase tracking-normal text-[#6B6B6B]">
                  <tr>
                    <th className="p-4 font-medium border-b border-[#E5E5E5]">Ảnh</th>
                    <th className="p-4 font-medium border-b border-[#E5E5E5]">Tiêu đề</th>
                    <th className="p-4 font-medium border-b border-[#E5E5E5]">Link</th>
                    <th className="p-4 font-medium border-b border-[#E5E5E5]">Vị trí</th>
                    <th className="p-4 font-medium border-b border-[#E5E5E5] text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="text-[#111]">
                  {collections.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="p-8 text-center text-gray-500">
                        Chưa có bộ sưu tập nào.
                      </td>
                    </tr>
                  ) : (
                    collections.map((item) => (
                      <tr key={item._id} className="border-b border-[#E5E5E5] hover:bg-[#FAFAFA] transition-colors">
                        <td className="p-4">
                          <SiteImage src={item.imageUrl} alt={item.title} width={64} height={64} sizes="64px" className="w-16 h-16 object-cover border border-gray-200" />
                        </td>
                        <td className="p-4 font-medium">{item.title}</td>
                        <td className="p-4 text-gray-500">{item.link}</td>
                        <td className="p-4 text-gray-500">{item.position}</td>
                        <td className="p-4 text-right">
                          <button
                            onClick={() => handleEdit(item)}
                            className="text-blue-500 hover:text-blue-700 font-bold text-xs uppercase tracking-normal mr-4"
                          >
                            Sửa
                          </button>
                          <button
                            onClick={() => handleDelete(item._id)}
                            className="text-red-500 hover:text-red-700 font-bold text-xs uppercase tracking-normal"
                          >
                            Xóa
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
