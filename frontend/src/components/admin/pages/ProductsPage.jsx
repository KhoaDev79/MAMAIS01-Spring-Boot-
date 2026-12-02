"use client";
import { useState, useEffect, useCallback } from 'react';
import { useUrlState } from '@/hooks/useUrlState';
import toast from 'react-hot-toast';
import AdminHeader from '@/components/admin/components/AdminHeader';
import ProductFormModal from '@/components/admin/components/ProductFormModal';
import Spinner from '@/components/ui/Spinner';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getProductsAPI, deleteProductAPI, updateProductAPI } from '@/api/productApi';
import { formatVND } from '@/utils/formatCurrency';
import SiteImage from '@/components/ui/SiteImage';

const STATUS_DOT = {
  true: 'bg-green-500',
  false: 'bg-red-400',
};

const AdminProductsPage = () => {
  const [search, setSearch] = useUrlState('q', ''); // giữ trên URL: F5 không mất ô tìm / trang
  const [page, setPage] = useUrlState('page', 1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [positionChanges, setPositionChanges] = useState({});

  const loadProducts = useCallback(async () => {
    try {
      const params = { page, limit: 15, admin: 'true' };
      if (search) params.search = search;
      const { data } = await getProductsAPI(params);
      return data;
    } catch (error) {
      toast.error('Không thể tải sản phẩm');
      throw error;
    }
  }, [page, search]);
  const { data, isLoading: isFetching, reload: fetchProducts } = useAsyncData(loadProducts);
  const products = data?.products ?? [];
  const pagination = data?.pagination ?? { page: 1, pages: 1, total: 0 };
  const [isSavingPositions, setIsSavingPositions] = useState(false);
  const isLoading = isFetching || isSavingPositions;

  useEffect(() => {
    document.title = 'Quản lý sản phẩm — Admin';
  }, []);

  const handleDelete = async (product) => {
    if (!window.confirm(`Xóa "${product.name}"?`)) return;
    try {
      await deleteProductAPI(product._id);
      toast.success('Đã xóa sản phẩm');
      fetchProducts();
    } catch {
      toast.error('Xóa thất bại');
    }
  };

  const handleBatchUpdatePositions = async () => {
    setIsSavingPositions(true);
    try {
      const promises = Object.entries(positionChanges).map(([id, newPos]) => {
        return updateProductAPI(id, { position: Number(newPos) });
      });
      await Promise.all(promises);
      toast.success('Đã cập nhật các vị trí thành công!');
      setPositionChanges({});
      setIsSavingPositions(false);
      fetchProducts();
    } catch {
      toast.error('Có lỗi xảy ra khi cập nhật vị trí');
      setIsSavingPositions(false);
    }
  };

  const openCreate = () => { setEditProduct(null); setModalOpen(true); };
  const openEdit = (p) => { setEditProduct(p); setModalOpen(true); };

  return (
    <div className="flex-1 overflow-auto bg-white">
      <AdminHeader title="Quản lý sản phẩm" />
      <div className="p-8 max-w-7xl mx-auto">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <input
            type="text"
            placeholder="Tìm kiếm sản phẩm..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="flex-1 bg-transparent border-b border-[#E5E5E5] px-0 py-3 text-sm text-[#111] placeholder-[#6B6B6B] focus:outline-none focus:border-[#111] transition-colors"
          />
          <button
            onClick={handleBatchUpdatePositions}
            disabled={Object.keys(positionChanges).length === 0}
            className={`text-xs uppercase tracking-normal font-medium px-6 py-3 transition-colors duration-150 ${
              Object.keys(positionChanges).length > 0
                ? 'text-white bg-black hover:bg-black/80'
                : 'text-gray-400 bg-gray-100 cursor-not-allowed'
            }`}
          >
            Lưu Vị Trí {Object.keys(positionChanges).length > 0 ? `(${Object.keys(positionChanges).length})` : ''}
          </button>
          <button
            onClick={openCreate}
            className="text-xs uppercase tracking-normal font-medium text-[#111] px-6 py-3 hover:bg-[#F5F5F5] transition-colors duration-150"
            style={{ border: '1px solid #111' }}
          >
            + Thêm sản phẩm
          </button>
        </div>

        {/* Summary */}
        <p className="text-xs text-[#6B6B6B] uppercase tracking-normal mb-2">{pagination.total} sản phẩm</p>
        {/* Quy tắc hiển thị ở cửa hàng (backend ProductRepositoryCustomImpl.inStockFirst) */}
        <p className="text-xs text-[#6B6B6B] mb-6">
          Vị trí nhỏ hiện trước. Ở cửa hàng, món <span className="text-[#111]">hết hàng</span> (mọi size = 0) tự xuống cuối danh sách
          (vẫn giữ thứ tự Vị trí giữa các món hết hàng) và tự quay lại chỗ cũ khi có hàng — không cần sửa Vị trí.
        </p>

        {/* Table */}
        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid #E5E5E5' }}>
                  <th className="text-left px-4 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-normal">Sản phẩm</th>
                  <th className="text-center px-4 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-normal hidden sm:table-cell">Vị trí</th>
                  <th className="text-left px-4 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-normal hidden sm:table-cell">STOCK</th>
                  <th className="text-right px-4 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-normal">Giá</th>
                  <th className="text-center px-4 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-normal hidden md:table-cell">Bán</th>
                  <th className="text-center px-4 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-normal hidden md:table-cell">Trạng thái</th>
                  <th className="text-center px-4 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-normal">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product._id} className="hover:bg-[#FAFAFA] transition-colors duration-100" style={{ borderBottom: '1px solid #F0F0F0' }}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <SiteImage
                          src={product.images?.[0] || 'https://via.placeholder.com/40'}
                          alt={product.name}
                          width={40} height={40} sizes="40px"
                          className="w-10 h-10 object-cover flex-shrink-0 bg-[#F5F5F5]"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#111] whitespace-nowrap">{product.name}</p>
                          {product.isFeatured && (
                            <span className="inline-block text-[10px] uppercase tracking-normal px-2 py-0.5 mt-1 text-[#111] bg-white" style={{ border: '1px solid #111' }}>
                              Nổi bật
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center hidden sm:table-cell">
                      <input
                        type="number"
                        className="w-16 text-center text-xs p-1.5 border border-gray-300 rounded bg-white text-black focus:border-black focus:outline-none transition-colors"
                        value={positionChanges[product._id] !== undefined ? positionChanges[product._id] : (product.position !== undefined ? product.position : 9999)}
                        onChange={(e) => {
                          setPositionChanges(prev => ({
                            ...prev,
                            [product._id]: e.target.value
                          }));
                        }}
                      />
                      {!product.variants?.some((v) => (v.stock || 0) > 0) && (
                        <span className="block mt-1 text-[10px] text-[#92400E] whitespace-nowrap" title="Ở cửa hàng, món hết hàng tự xuống cuối danh sách">
                          Hết hàng · hiện cuối
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-xs font-semibold text-[#111]">
                          {product.variants?.reduce((sum, v) => sum + (v.stock || 0), 0) || 0} <span className="font-normal text-[#6B6B6B]">items</span>
                        </span>
                        <span className="text-xs text-[#6B6B6B] uppercase mt-0.5">
                          {(() => {
                            if (!product.variants || product.variants.length === 0) return '—';
                            const sizeMap = product.variants.reduce((acc, v) => {
                              acc[v.size] = (acc[v.size] || 0) + (v.stock || 0);
                              return acc;
                            }, {});
                            return Object.entries(sizeMap)
                              .map(([size, count]) => `${count}${size}`)
                              .join(', ');
                          })()}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <p className="text-sm font-semibold text-[#111]">{formatVND(product.price)}</p>
                      {product.originalPrice > product.price && (
                        <p className="text-xs text-[#6B6B6B] line-through">{formatVND(product.originalPrice)}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center hidden md:table-cell">
                      <span className="text-xs text-[#6B6B6B]">{product.sold}</span>
                    </td>
                    <td className="px-4 py-3 text-center hidden md:table-cell">
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#111]">
                        <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[product.isActive]}`} />
                        {product.isActive ? 'Đang bán' : 'Đã ẩn'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-3">
                        <button onClick={() => openEdit(product)} className="text-xs text-[#6B6B6B] hover:text-[#111] transition-colors uppercase tracking-normal">
                          Sửa
                        </button>
                        <button onClick={() => handleDelete(product)} className="text-xs text-[#6B6B6B] hover:text-red-500 transition-colors uppercase tracking-normal">
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {products.length === 0 && (
              <div className="text-center py-16 text-xs text-[#6B6B6B] uppercase tracking-normal">Không tìm thấy sản phẩm</div>
            )}
          </div>
        )}

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="flex justify-center items-center gap-4 mt-8">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={page === 1}
              className="text-xs uppercase tracking-normal text-[#6B6B6B] hover:text-[#111] disabled:opacity-30 transition-colors"
            >
              ← Trước
            </button>
            <span className="text-xs text-[#6B6B6B]">{page} / {pagination.pages}</span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page === pagination.pages}
              className="text-xs uppercase tracking-normal text-[#6B6B6B] hover:text-[#111] disabled:opacity-30 transition-colors"
            >
              Sau →
            </button>
          </div>
        )}
      </div>

      <ProductFormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} product={editProduct} onSuccess={fetchProducts} />
    </div>
  );
};

export default AdminProductsPage;
