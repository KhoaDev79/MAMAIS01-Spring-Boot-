// Trang chủ: server đang tải bố cục → màn tối 1 màn hình (như video bìa đang tải) thay vì đứng yên ở trang cũ.
// Nằm trong nhóm (home) để chỉ áp cho trang chủ, không áp cho các trang khác.
export default function Loading() {
  return <div role="status" aria-label="Đang tải" className="h-[100svh] bg-[#111]" />;
}
