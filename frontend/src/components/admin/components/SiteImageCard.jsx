"use client";
/* eslint-disable @next/next/no-img-element -- ảnh xem trước trong trang quản trị */
import { useState } from 'react';
import toast from 'react-hot-toast';
import { RotateCcw, Upload, Loader2 } from 'lucide-react';
import { updateSiteImageAPI, resetSiteImageAPI, uploadImageAPI } from '@/api/uploadApi';
import { refreshSiteImages, isVideoUrl, videoPoster, IMAGE_TYPES, VIDEO_TYPES } from '@/lib/siteImages';

const VIDEO_MAX_MB = 100;
const acceptOf = (slot) => [...IMAGE_TYPES, ...(slot.video ? VIDEO_TYPES : [])].join(',');

/**
 * Thẻ thay ảnh 1 vị trí ảnh website (SITE_IMAGE_SLOTS): xem trước, "Đổi ảnh" (tải lên Cloudinary, lưu ngay),
 * "Khôi phục" về ảnh gốc. Dùng ở Product Grid (banner đầu trang Shop, ảnh menu / đăng nhập / trợ giúp).
 * `custom`: ảnh đã thay (nếu có) · `onChange(url | null)`: báo trang cha sau khi đổi / khôi phục.
 */
export default function SiteImageCard({ slot, custom, onChange, previewClass = 'aspect-[4/3]' }) {
  const [state, setState] = useState(undefined); // % tiến độ | 'reset'

  const upload = async (file) => {
    if (!file) return;
    const video = VIDEO_TYPES.includes(file.type);
    if (!acceptOf(slot).split(',').includes(file.type)) {
      return toast.error(slot.video ? 'Chỉ nhận ảnh JPG, PNG, WebP, GIF, AVIF hoặc video MP4, WebM, MOV' : 'Chỉ nhận ảnh JPG, PNG, WebP, GIF, AVIF');
    }
    if (video && file.size > VIDEO_MAX_MB * 1024 * 1024) return toast.error(`Video quá lớn (tối đa ${VIDEO_MAX_MB} MB)`);
    if (!video && file.size > 10 * 1024 * 1024) return toast.error('Ảnh quá lớn (tối đa 10 MB)');
    setState(0);
    try {
      const res = await uploadImageAPI(file, 'site', (p) => setState(p));
      await updateSiteImageAPI(slot.key, { url: res.url, publicId: res.publicId });
      onChange?.(res.url);
      refreshSiteImages();
      toast.success(`Đã thay "${slot.label}"`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không thay được ảnh');
    } finally {
      setState(undefined);
    }
  };

  const reset = async () => {
    if (!window.confirm(`Khôi phục ảnh gốc cho "${slot.label}"?`)) return;
    setState('reset');
    try {
      await resetSiteImageAPI(slot.key);
      onChange?.(null);
      refreshSiteImages();
      toast.success('Đã khôi phục ảnh gốc');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không khôi phục được');
    } finally {
      setState(undefined);
    }
  };

  const src = custom || slot.default;
  return (
    <div className="border border-[#E5E5E5] bg-white">
      <div className={`relative ${previewClass} bg-[#F5F5F5] overflow-hidden`}>
        {isVideoUrl(src) ? (
          <video src={src} poster={videoPoster(src)} muted loop playsInline autoPlay aria-label={slot.label} className="w-full h-full object-cover" />
        ) : (
          <img src={src} alt={slot.label} className="w-full h-full object-cover" />
        )}
        <span className={`absolute top-2 left-2 text-[10px] font-semibold uppercase px-2 py-1 ${custom ? 'bg-[#111] text-white' : 'bg-white/90 text-[#6B6B6B]'}`}>
          {custom ? 'Đã thay' : 'Ảnh gốc'}
        </span>
        {state !== undefined && (
          <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center gap-2 text-xs text-[#111]">
            <Loader2 size={20} className="animate-spin" />
            {state === 'reset' ? 'Đang khôi phục…' : `Đang tải ${state}%`}
          </div>
        )}
      </div>
      <div className="p-4">
        <p className="text-sm font-medium text-[#111]">{slot.label}</p>
        <p className="mt-0.5 text-xs text-[#6B6B6B]">Nên dùng: {slot.hint}</p>
        <div className="mt-3 flex items-center gap-2">
          <label className={`inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold uppercase bg-[#111] text-white hover:bg-[#333] cursor-pointer ${state !== undefined ? 'pointer-events-none opacity-50' : ''}`}>
            <Upload size={13} /> {slot.video ? 'Đổi ảnh / video' : 'Đổi ảnh'}
            <input type="file" accept={acceptOf(slot)} hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {custom && (
            <button type="button" onClick={reset} disabled={state !== undefined}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold uppercase border border-[#E5E5E5] text-[#111] hover:border-[#111] disabled:opacity-50">
              <RotateCcw size={13} /> Khôi phục
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
