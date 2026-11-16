"use client";
import { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import { RotateCcw, Upload, Loader2, ExternalLink } from 'lucide-react';
import AdminHeader from '@/components/admin/components/AdminHeader';
import Spinner from '@/components/ui/Spinner';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getSiteImagesAPI, updateSiteImageAPI, resetSiteImageAPI, uploadImageAPI } from '@/api/uploadApi';
import { SITE_IMAGE_SLOTS, refreshSiteImages, isVideoUrl, videoPoster, IMAGE_TYPES, VIDEO_TYPES } from '@/lib/siteImages';

const PAGE_OF = { 'Trang chủ': '/', 'Trang Shop': '/shop', 'Menu SHOP': '/', 'Trang đăng nhập': '/auth' };
const VIDEO_MAX_MB = 100;
const acceptOf = (slot) => [...IMAGE_TYPES, ...(slot.video ? VIDEO_TYPES : [])].join(',');

/**
 * Hình ảnh website: thay ảnh từng vị trí (trang chủ, banner Shop, menu, trang đăng nhập) bằng cách tải ảnh lên
 * Cloudinary — không cần sửa code hay dán URL. "Khôi phục" đưa vị trí về ảnh gốc.
 */
export default function SiteImagesPage() {
  const load = useCallback(() => getSiteImagesAPI().then(({ data }) => data.images || {}), []);
  const { data: overrides, isLoading, setData } = useAsyncData(load);
  const [busy, setBusy] = useState({}); // key → % tiến độ | 'reset'

  const upload = async (slot, file) => {
    if (!file) return;
    const video = VIDEO_TYPES.includes(file.type);
    if (!acceptOf(slot).split(',').includes(file.type)) {
      return toast.error(slot.video ? 'Chỉ nhận ảnh JPG, PNG, WebP, GIF, AVIF hoặc video MP4, WebM, MOV' : 'Chỉ nhận ảnh JPG, PNG, WebP, GIF, AVIF');
    }
    if (video && file.size > VIDEO_MAX_MB * 1024 * 1024) return toast.error(`Video quá lớn (tối đa ${VIDEO_MAX_MB} MB)`);
    if (!video && file.size > 10 * 1024 * 1024) return toast.error('Ảnh quá lớn (tối đa 10 MB)');
    setBusy((b) => ({ ...b, [slot.key]: 0 }));
    try {
      const res = await uploadImageAPI(file, 'site', (p) => setBusy((b) => ({ ...b, [slot.key]: p })));
      await updateSiteImageAPI(slot.key, { url: res.url, publicId: res.publicId });
      setData((d) => ({ ...(d || {}), [slot.key]: res.url }));
      refreshSiteImages();
      toast.success(`Đã thay "${slot.label}"`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không thay được ảnh');
    } finally {
      setBusy((b) => { const n = { ...b }; delete n[slot.key]; return n; });
    }
  };

  const reset = async (slot) => {
    if (!window.confirm(`Khôi phục ảnh gốc cho "${slot.label}"?`)) return;
    setBusy((b) => ({ ...b, [slot.key]: 'reset' }));
    try {
      await resetSiteImageAPI(slot.key);
      setData((d) => { const n = { ...(d || {}) }; delete n[slot.key]; return n; });
      refreshSiteImages();
      toast.success('Đã khôi phục ảnh gốc');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không khôi phục được');
    } finally {
      setBusy((b) => { const n = { ...b }; delete n[slot.key]; return n; });
    }
  };

  const groups = [...new Set(SITE_IMAGE_SLOTS.map((s) => s.group))];
  const changed = Object.keys(overrides || {}).length;

  return (
    <div>
      <AdminHeader title="Hình ảnh website" />
      <div className="p-8 max-w-7xl mx-auto">
        <p className="text-sm text-[#6B6B6B] mb-8">
          Bấm <b className="text-[#111]">Đổi ảnh</b> để tải ảnh mới lên (lưu trên Cloudinary, website cập nhật ngay).
          {' '}{changed > 0 ? `${changed} vị trí đang dùng ảnh đã thay.` : 'Tất cả vị trí đang dùng ảnh gốc.'}
        </p>

        {isLoading && !overrides ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : groups.map((group) => (
          <section key={group} className="mb-10">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-semibold uppercase text-[#111]">{group}</h2>
              <a href={PAGE_OF[group]} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-[#6B6B6B] hover:text-[#111]">
                Xem trang <ExternalLink size={12} />
              </a>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {SITE_IMAGE_SLOTS.filter((s) => s.group === group).map((slot) => {
                const custom = overrides?.[slot.key];
                const state = busy[slot.key];
                return (
                  <div key={slot.key} className="border border-[#E5E5E5] bg-white">
                    <div className="relative aspect-[4/3] bg-[#F5F5F5] overflow-hidden">
                      {isVideoUrl(custom || slot.default) ? (
                        <video src={custom || slot.default} poster={videoPoster(custom || slot.default)} muted loop playsInline autoPlay
                          aria-label={slot.label} className="w-full h-full object-cover" />
                      ) : (
                        <img src={custom || slot.default} alt={slot.label} className="w-full h-full object-cover" />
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
                          <input type="file" accept={acceptOf(slot)} hidden onChange={(e) => { upload(slot, e.target.files?.[0]); e.target.value = ''; }} />
                        </label>
                        {custom && (
                          <button type="button" onClick={() => reset(slot)} disabled={state !== undefined}
                            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold uppercase border border-[#E5E5E5] text-[#111] hover:border-[#111] disabled:opacity-50">
                            <RotateCcw size={13} /> Khôi phục
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
