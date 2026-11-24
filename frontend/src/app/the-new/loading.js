// Server đang tải bố cục The New → khung ảnh bìa trống (cùng màu nền ảnh) thay vì đứng yên ở trang cũ
export default function Loading() {
  return <div role="status" aria-label="Đang tải" className="h-[100svh] bg-[#EFEDE9]" />;
}
