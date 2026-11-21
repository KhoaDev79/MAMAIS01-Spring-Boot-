"use client";
import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Eye, X, Truck, Printer } from 'lucide-react';
import AdminHeader from '@/components/admin/components/AdminHeader';
import Spinner from '@/components/ui/Spinner';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getAllOrdersAPI, updateOrderStatusAPI, updateOrderShippingAPI, createShipmentAPI, createShipmentsAPI } from '@/api/orderApi';
import { carrierName, canCreateShipment, canPrintLabel } from '@/utils/shipping';
import { formatVND, formatDate } from '@/utils/formatCurrency';
import { ORDER_STATUS } from '@/utils/constants';
import { orderCode } from '@/utils/orderCode';

const STATUS_OPTIONS = ['', 'pending', 'confirmed', 'shipping', 'completed', 'cancelled'];
const STATUS_LABELS = { '': 'Tất cả', ...Object.fromEntries(Object.entries(ORDER_STATUS).map(([k, v]) => [k, v.label])) };

const STATUS_DOT = {
  pending: 'bg-yellow-500',
  confirmed: 'bg-blue-500',
  shipping: 'bg-orange-500',
  completed: 'bg-green-500',
  cancelled: 'bg-red-400',
};

const AdminOrdersPage = () => {
  const [filterStatus, setFilterStatus] = useState('');
  const [page, setPage] = useState(1);
  const [updatingId, setUpdatingId] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditingShipping, setIsEditingShipping] = useState(false);
  const [editShippingForm, setEditShippingForm] = useState({});
  const [isSavingShipping, setIsSavingShipping] = useState(false);
  // Đơn đang chọn (in tem / tạo vận đơn hàng loạt). Chỉ tính các đơn của trang đang xem.
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [isBulkShipping, setIsBulkShipping] = useState(false);

  const loadOrders = useCallback(async () => {
    try {
      const params = { page, limit: 20 };
      if (filterStatus) params.status = filterStatus;
      const { data } = await getAllOrdersAPI(params);
      return data;
    } catch (error) {
      toast.error('Không thể tải đơn hàng');
      throw error;
    }
  }, [page, filterStatus]);
  const { data, isLoading, reload: fetchOrders, setData } = useAsyncData(loadOrders);
  const orders = data?.orders ?? [];
  const pagination = data?.pagination ?? { page: 1, pages: 1, total: 0 };

  useEffect(() => {
    document.title = 'Quản lý đơn hàng — Admin';
  }, []);

  const selectedOrders = orders.filter((o) => selectedIds.has(o._id));
  const allSelected = orders.length > 0 && selectedOrders.length === orders.length;
  const shippableSelected = selectedOrders.filter(canCreateShipment);
  const printableSelected = selectedOrders.filter(canPrintLabel);

  const toggleSelect = (id) => setSelectedIds((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleSelectAll = () => setSelectedIds(allSelected ? new Set() : new Set(orders.map((o) => o._id)));

  /** Mở trang in tem (tab mới) cho các đơn đã có mã vận đơn. */
  const printLabels = (list) => {
    if (!list.length) return;
    window.open(`/admin/orders/labels?ids=${list.map((o) => o._id).join(',')}`, '_blank', 'noopener');
  };

  /** Tạo vận đơn 1 đơn: đơn đã xác nhận → có mã SPX + chuyển "Đang giao" (khách nhận email kèm mã). */
  const handleCreateShipment = async (order) => {
    const unpaidTransfer = order.paymentMethod === 'bank_transfer' && order.paymentStatus !== 'paid';
    if (unpaidTransfer && !window.confirm('Đơn chuyển khoản chưa ghi nhận thanh toán. Bạn ĐÃ NHẬN ĐƯỢC TIỀN của khách chưa?\n\nOK = đã nhận tiền, tạo vận đơn.')) return;
    setUpdatingId(order._id);
    try {
      // Chuyển khoản: ghi nhận đã trả tiền cùng lúc chuyển "Đang giao" (server tạo vận đơn ở bước này)
      const { data: res } = unpaidTransfer
        ? await updateOrderStatusAPI(order._id, { orderStatus: 'shipping', paymentStatus: 'paid' })
        : await createShipmentAPI(order._id);
      toast.success(`Đã tạo vận đơn ${res.order?.trackingNumber || ''}`);
      fetchOrders();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Tạo vận đơn thất bại');
    } finally {
      setUpdatingId(null);
    }
  };

  /** Tạo vận đơn hàng loạt cho các đơn đang chọn; đơn lỗi được báo riêng, không làm hỏng các đơn khác. */
  const handleBulkShip = async () => {
    const list = shippableSelected;
    if (!list.length) return;
    if (!window.confirm(`Tạo vận đơn SPX cho ${list.length} đơn và chuyển sang "Đang giao"?`)) return;
    setIsBulkShipping(true);
    try {
      const { data: res } = await createShipmentsAPI(list.map((o) => o._id));
      const failed = (res.results || []).filter((r) => !r.ok);
      if (res.created > 0) toast.success(`Đã tạo ${res.created} vận đơn`);
      if (failed.length) {
        const codeOf = (id) => orderCode(list.find((o) => o._id === id) || { _id: id });
        toast.error(failed.map((r) => `${codeOf(r.id)}: ${r.message}`).join('\n'), { duration: 8000 });
      }
      fetchOrders();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Tạo vận đơn thất bại');
    } finally {
      setIsBulkShipping(false);
    }
  };

  const handleStatusUpdate = async (order, newStatus) => {
    const orderId = order._id;
    const body = { orderStatus: newStatus };
    // Quy tắc server: đơn chuyển khoản phải nhận tiền trước khi giao; hủy đơn đã thanh toán phải hoàn tiền cùng lúc
    if (['shipping', 'completed'].includes(newStatus) && order.paymentMethod === 'bank_transfer' && order.paymentStatus !== 'paid') {
      if (!window.confirm('Đơn chuyển khoản chưa ghi nhận thanh toán. Bạn ĐÃ NHẬN ĐƯỢC TIỀN của khách chưa?\n\nOK = đã nhận tiền, tiếp tục giao hàng.')) return;
      body.paymentStatus = 'paid';
    }
    if (newStatus === 'cancelled' && order.paymentStatus === 'paid') {
      if (!window.confirm('Đơn này khách ĐÃ THANH TOÁN. Hủy đơn nghĩa là bạn đã / sẽ hoàn tiền cho khách.\n\nOK = hủy đơn và ghi nhận đã hoàn tiền.')) return;
      body.paymentStatus = 'refunded';
    }
    setUpdatingId(orderId);
    try {
      const { data: res } = await updateOrderStatusAPI(orderId, body);
      toast.success(res.order?.trackingNumber && newStatus === 'shipping'
        ? `Đã chuyển sang Đang giao — vận đơn ${res.order.trackingNumber}`
        : 'Cập nhật trạng thái thành công');
      fetchOrders();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Cập nhật thất bại');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleEditShippingClick = () => {
    setEditShippingForm({
      fullName: selectedOrder.shippingInfo?.fullName || '',
      email: selectedOrder.shippingInfo?.email || '',
      phone: selectedOrder.shippingInfo?.phone || '',
      street: selectedOrder.shippingInfo?.street || '',
      ward: selectedOrder.shippingInfo?.ward || '',
      district: selectedOrder.shippingInfo?.district || '',
      province: selectedOrder.shippingInfo?.province || '',
      note: selectedOrder.shippingInfo?.note || '',
    });
    setIsEditingShipping(true);
  };

  const handleSaveShipping = async () => {
    setIsSavingShipping(true);
    try {
      const { data } = await updateOrderShippingAPI(selectedOrder._id, editShippingForm);
      setSelectedOrder(data.order);
      setData((prev) => prev && { ...prev, orders: prev.orders.map(o => o._id === data.order._id ? data.order : o) });
      setIsEditingShipping(false);
      toast.success('Cập nhật địa chỉ thành công');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Lỗi khi cập nhật địa chỉ');
    } finally {
      setIsSavingShipping(false);
    }
  };

  return (
    <div className="flex-1 overflow-auto bg-white">
      <AdminHeader title="Quản lý đơn hàng" />
      <div className="p-8 max-w-7xl mx-auto">
        {/* Status filter tabs */}
        <div className="flex flex-wrap gap-6 mb-8" style={{ borderBottom: '1px solid #E5E5E5' }}>
          {STATUS_OPTIONS.map((s) => (
            <button
              key={s || 'all'}
              onClick={() => { setFilterStatus(s); setPage(1); }}
              className={`pb-3 text-xs uppercase tracking-normal transition-colors duration-150 ${
                filterStatus === s
                  ? 'text-[#111] font-medium border-b-2 border-[#111]'
                  : 'text-[#6B6B6B] hover:text-[#111]'
              }`}
              style={filterStatus === s ? { marginBottom: '-1px' } : {}}
            >
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 min-h-[36px]">
          <p className="text-xs text-[#6B6B6B] uppercase tracking-normal">{pagination.total} đơn hàng</p>
          {selectedOrders.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-[#6B6B6B]">Đã chọn {selectedOrders.length}</span>
              <button type="button" onClick={handleBulkShip} disabled={!shippableSelected.length || isBulkShipping}
                className="inline-flex items-center gap-2 text-xs uppercase tracking-normal font-medium px-4 py-2 text-white bg-black hover:bg-black/80 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors">
                <Truck size={14} /> {isBulkShipping ? 'Đang tạo…' : `Tạo vận đơn (${shippableSelected.length})`}
              </button>
              <button type="button" onClick={() => printLabels(printableSelected)} disabled={!printableSelected.length}
                className="inline-flex items-center gap-2 text-xs uppercase tracking-normal font-medium px-4 py-2 text-[#111] border border-[#111] hover:bg-[#F5F5F5] disabled:border-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors">
                <Printer size={14} /> In tem ({printableSelected.length})
              </button>
              <button type="button" onClick={() => setSelectedIds(new Set())} className="text-xs text-[#6B6B6B] hover:text-[#111] underline underline-offset-2">
                Bỏ chọn
              </button>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid #E5E5E5' }}>
                  <th className="pl-4 py-3 w-8">
                    <input type="checkbox" aria-label="Chọn tất cả đơn trong trang" checked={allSelected} onChange={toggleSelectAll}
                      disabled={!orders.length} className="accent-black cursor-pointer" />
                  </th>
                  {['Mã đơn', 'Khách hàng', 'Tổng tiền', 'Thanh toán', 'Ngày đặt', 'Trạng thái', 'Thao tác'].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-normal">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const status = ORDER_STATUS[order.orderStatus];
                  return (
                    <tr key={order._id} className={`hover:bg-[#FAFAFA] transition-colors duration-100 ${selectedIds.has(order._id) ? 'bg-[#FAFAFA]' : ''}`} style={{ borderBottom: '1px solid #F0F0F0' }}>
                      <td className="pl-4 py-3">
                        <input type="checkbox" aria-label={`Chọn đơn ${orderCode(order)}`} checked={selectedIds.has(order._id)}
                          onChange={() => toggleSelect(order._id)} className="accent-black cursor-pointer" />
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-sm font-semibold text-[#111] tracking-normal">
                          {orderCode(order)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {(order.userObj || (typeof order.user === 'object' && order.user)) ? (
                          <>
                            <p className="text-sm text-[#111]">{(order.userObj || order.user).name}</p>
                            <p className="text-xs text-[#6B6B6B]">{(order.userObj || order.user).email}</p>
                          </>
                        ) : (
                          <>
                            <p className="text-sm text-[#111]">{order.shippingInfo?.fullName || 'Khách vãng lai'}</p>
                            <p className="text-xs text-[#6B6B6B]">{order.shippingInfo?.phone || 'Không có SĐT'}</p>
                            {(!order.user || order.isGuest) && <span className="text-[10px] bg-gray-200 text-gray-600 px-1.5 py-0.5 rounded uppercase mt-1 inline-block">Guest</span>}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm font-semibold text-[#111]">{formatVND(order.totalPrice)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-[#6B6B6B] uppercase">{order.paymentMethod}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-[#6B6B6B]">{formatDate(order.createdAt)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#111]">
                          <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[order.orderStatus]}`} />
                          {status?.label}
                        </span>
                        {order.trackingNumber && (
                          <p className="mt-1 font-mono text-[11px] text-[#6B6B6B]" title={carrierName(order.carrier)}>{order.trackingNumber}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <select
                            value={order.orderStatus}
                            onChange={(e) => handleStatusUpdate(order, e.target.value)}
                            disabled={updatingId === order._id}
                            className="bg-white border-b border-[#E5E5E5] rounded-none px-1 py-1 text-xs text-[#111] focus:outline-none focus:border-[#111] disabled:opacity-50 transition-colors"
                          >
                            {['pending', 'confirmed', 'shipping', 'completed', 'cancelled'].map((s) => (
                              <option key={s} value={s}>{ORDER_STATUS[s]?.label}</option>
                            ))}
                          </select>
                          <button
                            onClick={() => { setSelectedOrder(order); setIsModalOpen(true); }}
                            className="p-1.5 text-[#6B6B6B] hover:text-[#111] hover:bg-[#F5F5F5] rounded transition-colors"
                            title="Xem chi tiết"
                          >
                            <Eye size={16} />
                          </button>
                          {canCreateShipment(order) && (
                            <button
                              onClick={() => handleCreateShipment(order)}
                              disabled={updatingId === order._id}
                              className="p-1.5 text-[#6B6B6B] hover:text-[#111] hover:bg-[#F5F5F5] rounded transition-colors disabled:opacity-40"
                              title="Tạo vận đơn SPX"
                              aria-label={`Tạo vận đơn cho đơn ${orderCode(order)}`}
                            >
                              <Truck size={16} />
                            </button>
                          )}
                          {canPrintLabel(order) && (
                            <button
                              onClick={() => printLabels([order])}
                              className="p-1.5 text-[#6B6B6B] hover:text-[#111] hover:bg-[#F5F5F5] rounded transition-colors"
                              title="In tem giao hàng"
                              aria-label={`In tem đơn ${orderCode(order)}`}
                            >
                              <Printer size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {orders.length === 0 && (
              <div className="text-center py-16 text-xs text-[#6B6B6B] uppercase tracking-normal">Không có đơn hàng</div>
            )}
          </div>
        )}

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

      {/* Order Detail Modal */}
      {isModalOpen && selectedOrder && (
        <div className="fixed inset-0 z-50 flex justify-center items-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto" style={{ border: '1px solid #E5E5E5' }}>
            <div className="sticky top-0 bg-white flex justify-between items-center p-6" style={{ borderBottom: '1px solid #E5E5E5' }}>
              <h2 className="text-sm uppercase tracking-normal font-semibold text-[#111]">
                Chi tiết đơn hàng {orderCode(selectedOrder)}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-[#6B6B6B] hover:text-[#111] transition-colors">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 space-y-8">
              {/* Customer & Shipping */}
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xs uppercase tracking-normal font-medium text-[#111]">Thông tin giao hàng</h3>
                  {!isEditingShipping ? (
                    <button onClick={handleEditShippingClick} className="text-[10px] uppercase font-medium text-[#6B6B6B] hover:text-[#111] underline">Sửa</button>
                  ) : (
                    <div className="flex gap-3">
                      <button onClick={() => setIsEditingShipping(false)} disabled={isSavingShipping} className="text-[10px] uppercase font-medium text-[#6B6B6B] hover:text-[#111]">Hủy</button>
                      <button onClick={handleSaveShipping} disabled={isSavingShipping} className="text-[10px] uppercase font-medium text-[#111] hover:underline">{isSavingShipping ? 'Đang lưu...' : 'Lưu'}</button>
                    </div>
                  )}
                </div>
                
                {isEditingShipping ? (
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <label className="block text-[10px] text-[#6B6B6B] uppercase mb-1">Người nhận</label>
                      <input type="text" value={editShippingForm.fullName} onChange={(e) => setEditShippingForm({...editShippingForm, fullName: e.target.value})} className="w-full border border-[#E5E5E5] px-2 py-1.5 focus:outline-none focus:border-[#111] text-xs" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#6B6B6B] uppercase mb-1">Số điện thoại</label>
                      <input type="text" value={editShippingForm.phone} onChange={(e) => setEditShippingForm({...editShippingForm, phone: e.target.value})} className="w-full border border-[#E5E5E5] px-2 py-1.5 focus:outline-none focus:border-[#111] text-xs" />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[10px] text-[#6B6B6B] uppercase mb-1">Email</label>
                      <input type="email" value={editShippingForm.email} onChange={(e) => setEditShippingForm({...editShippingForm, email: e.target.value})} className="w-full border border-[#E5E5E5] px-2 py-1.5 focus:outline-none focus:border-[#111] text-xs" />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[10px] text-[#6B6B6B] uppercase mb-1">Số nhà / Đường</label>
                      <input type="text" value={editShippingForm.street} onChange={(e) => setEditShippingForm({...editShippingForm, street: e.target.value})} className="w-full border border-[#E5E5E5] px-2 py-1.5 focus:outline-none focus:border-[#111] text-xs" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#6B6B6B] uppercase mb-1">Phường / Xã</label>
                      <input type="text" value={editShippingForm.ward} onChange={(e) => setEditShippingForm({...editShippingForm, ward: e.target.value})} className="w-full border border-[#E5E5E5] px-2 py-1.5 focus:outline-none focus:border-[#111] text-xs" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#6B6B6B] uppercase mb-1">Quận / Huyện (đơn cũ — có thể để trống)</label>
                      <input type="text" value={editShippingForm.district} onChange={(e) => setEditShippingForm({...editShippingForm, district: e.target.value})} className="w-full border border-[#E5E5E5] px-2 py-1.5 focus:outline-none focus:border-[#111] text-xs" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#6B6B6B] uppercase mb-1">Tỉnh / Thành phố</label>
                      <input type="text" value={editShippingForm.province} onChange={(e) => setEditShippingForm({...editShippingForm, province: e.target.value})} className="w-full border border-[#E5E5E5] px-2 py-1.5 focus:outline-none focus:border-[#111] text-xs" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#6B6B6B] uppercase mb-1">Ghi chú</label>
                      <input type="text" value={editShippingForm.note} onChange={(e) => setEditShippingForm({...editShippingForm, note: e.target.value})} className="w-full border border-[#E5E5E5] px-2 py-1.5 focus:outline-none focus:border-[#111] text-xs" />
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-[#111] space-y-1">
                    <p><strong>Người nhận:</strong> {selectedOrder.shippingInfo?.fullName}</p>
                    <p><strong>Điện thoại:</strong> {selectedOrder.shippingInfo?.phone}</p>
                    {selectedOrder.shippingInfo?.email && <p><strong>Email:</strong> {selectedOrder.shippingInfo?.email}</p>}
                    <p><strong>Địa chỉ:</strong> {[selectedOrder.shippingInfo?.street, selectedOrder.shippingInfo?.ward, selectedOrder.shippingInfo?.district, selectedOrder.shippingInfo?.province].filter(Boolean).join(', ')}</p>
                    {selectedOrder.shippingInfo?.note && <p className="italic text-[#6B6B6B]">Ghi chú: {selectedOrder.shippingInfo?.note}</p>}
                  </div>
                )}
              </div>

              {/* Vận đơn */}
              {selectedOrder.trackingNumber && (
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-[#FAFAFA]" style={{ border: '1px solid #E5E5E5' }}>
                  <div className="text-sm text-[#111] space-y-1">
                    <p><strong>Vận đơn:</strong> <span className="font-mono">{selectedOrder.trackingNumber}</span> · {carrierName(selectedOrder.carrier)}</p>
                    {selectedOrder.shippedAt && <p className="text-xs text-[#6B6B6B]">Tạo lúc {formatDate(selectedOrder.shippedAt)}</p>}
                  </div>
                  {canPrintLabel(selectedOrder) && (
                    <button type="button" onClick={() => printLabels([selectedOrder])}
                      className="inline-flex items-center gap-2 text-xs uppercase tracking-normal font-medium px-4 py-2 text-[#111] border border-[#111] hover:bg-white transition-colors">
                      <Printer size={14} /> In tem
                    </button>
                  )}
                </div>
              )}

              {/* Items */}
              <div>
                <h3 className="text-xs uppercase tracking-normal font-medium text-[#111] mb-4">Sản phẩm ({selectedOrder.items?.length || 0})</h3>
                <div className="space-y-4">
                  {selectedOrder.items?.map((item, i) => (
                    <div key={i} className="flex gap-4 items-center">
                      <img src={item.image} alt={item.name} className="w-12 h-12 object-cover bg-[#F5F5F5] flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-[#111] uppercase tracking-normal">{item.name}</p>
                        <p className="text-xs text-[#6B6B6B]">Size: {item.size} · SL: {item.qty}</p>
                      </div>
                      <p className="text-sm font-medium text-[#111]">{formatVND(item.price * item.qty)}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Summary */}
              <div style={{ borderTop: '1px solid #E5E5E5', paddingTop: '1.5rem' }}>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs text-[#6B6B6B] uppercase tracking-normal">Tạm tính</span>
                  <span className="text-sm text-[#111]">{formatVND(selectedOrder.itemsPrice)}</span>
                </div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs text-[#6B6B6B] uppercase tracking-normal">Phí vận chuyển</span>
                  <span className="text-sm text-[#111]">{formatVND(selectedOrder.shippingPrice)}</span>
                </div>
                {selectedOrder.discountAmount > 0 && (
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs text-[#6B6B6B] uppercase tracking-normal">Giảm giá</span>
                    <span className="text-sm text-[#111]">-{formatVND(selectedOrder.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center mt-4">
                  <span className="text-xs font-semibold text-[#111] uppercase tracking-normal">Tổng cộng</span>
                  <span className="text-base font-bold text-[#111]">{formatVND(selectedOrder.totalPrice)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminOrdersPage;
