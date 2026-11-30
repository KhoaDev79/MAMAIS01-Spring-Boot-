"use client";
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ImagePlus, X, ChevronLeft, ChevronRight, Star, Link2, Loader2 } from 'lucide-react';
import { uploadImageAPI } from '@/api/uploadApi';
import SiteImage from '@/components/ui/SiteImage';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/avif';
const MAX_MB = 10;

/**
 * Ô tải ảnh lên Cloudinary cho trang quản trị — kéo thả hoặc bấm chọn, không cần dán URL.
 *
 * - `multiple`: danh sách ảnh (ảnh sản phẩm): đổi thứ tự bằng ‹ ›, ảnh đầu tiên là ảnh bìa (★ để đưa lên đầu), xóa ✕.
 * - đơn (album, ảnh trang chủ): 1 ảnh, tải ảnh mới là thay ảnh cũ.
 * - Kiểm tra loại / dung lượng ngay trên trình duyệt (server kiểm tra lại); hiện % tiến độ từng ảnh.
 * - Vẫn cho dán link (nút 🔗) cho trường hợp ảnh đã có sẵn ở nơi khác.
 *
 * value: string[] (multiple) | string (đơn) · onChange(next)
 */
export default function ImageUploader({ value, onChange, multiple = false, folder = 'products', aspect = 'aspect-square', label }) {
  const inputRef = useRef(null);
  const [uploads, setUploads] = useState([]); // [{ id, name, progress }]
  const [dragOver, setDragOver] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const [link, setLink] = useState('');
  const images = multiple ? (value || []) : (value ? [value] : []);
  // Danh sách mới nhất (ảnh tải lên xong sau vài giây vẫn ghép đúng vào danh sách lúc đó, không ghi đè đợt khác)
  const latest = useRef(images);
  useEffect(() => { latest.current = images; });

  const commit = (next) => onChange(multiple ? next : (next[next.length - 1] || ''));

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const valid = files.filter((f) => {
      if (!ACCEPT.split(',').includes(f.type)) { toast.error(`"${f.name}": chỉ nhận ảnh JPG, PNG, WebP, GIF, AVIF`); return false; }
      if (f.size > MAX_MB * 1024 * 1024) { toast.error(`"${f.name}": ảnh quá lớn (tối đa ${MAX_MB} MB)`); return false; }
      return true;
    });
    const batch = multiple ? valid : valid.slice(0, 1);
    if (!batch.length) return;

    const jobs = batch.map((file, i) => ({ id: `${Date.now()}-${i}`, name: file.name, progress: 0, file }));
    setUploads((u) => [...u, ...jobs.map(({ file, ...rest }) => rest)]);

    // Tải song song, giữ đúng thứ tự khách đã chọn
    const results = await Promise.all(jobs.map(async (job) => {
      try {
        const res = await uploadImageAPI(job.file, folder, (p) =>
          setUploads((u) => u.map((x) => (x.id === job.id ? { ...x, progress: p } : x))));
        return res.url;
      } catch (err) {
        toast.error(`"${job.name}": ${err.response?.data?.message || 'tải lên thất bại'}`);
        return null;
      } finally {
        setUploads((u) => u.filter((x) => x.id !== job.id));
      }
    }));
    const urls = results.filter(Boolean);
    if (urls.length) {
      commit([...latest.current, ...urls]);
      toast.success(urls.length > 1 ? `Đã tải lên ${urls.length} ảnh` : 'Đã tải ảnh lên');
    }
  };

  const addLink = () => {
    const url = link.trim();
    if (!/^https:\/\/\S+$/i.test(url)) { toast.error('Link ảnh phải bắt đầu bằng https://'); return; }
    commit([...images, url]);
    setLink('');
    setShowLink(false);
  };

  const move = (i, dir) => {
    const next = [...images];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    commit(next);
  };
  const makeCover = (i) => commit([images[i], ...images.filter((_, j) => j !== i)]);
  const remove = (i) => commit(images.filter((_, j) => j !== i));

  const busy = uploads.length > 0;
  const tile = multiple ? `w-24 ${aspect}` : `w-full max-w-xs ${aspect}`;

  return (
    <div>
      {label && <label className="block text-sm text-gray-400 mb-2">{label}</label>}

      <div className="flex flex-wrap gap-3">
        {images.map((url, i) => (
          <div key={`${url}-${i}`} className={`relative group ${tile} rounded-xl overflow-hidden bg-[#F5F5F5] border border-[#E5E5E5]`}>
            <SiteImage src={url} alt="" fill sizes="160px" className="object-cover" />
            {multiple && i === 0 && (
              <span className="absolute top-1 left-1 bg-black/75 text-white text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded">Bìa</span>
            )}
            <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-end justify-center gap-1 p-1">
              {multiple && (
                <>
                  <IconBtn label="Sang trái" onClick={() => move(i, -1)} disabled={i === 0}><ChevronLeft size={14} /></IconBtn>
                  {i > 0 && <IconBtn label="Đặt làm ảnh bìa" onClick={() => makeCover(i)}><Star size={13} /></IconBtn>}
                  <IconBtn label="Sang phải" onClick={() => move(i, 1)} disabled={i === images.length - 1}><ChevronRight size={14} /></IconBtn>
                </>
              )}
              <IconBtn label="Xóa ảnh" onClick={() => remove(i)} danger><X size={14} /></IconBtn>
            </div>
          </div>
        ))}

        {uploads.map((u) => (
          <div key={u.id} className={`relative ${tile} rounded-xl border border-dashed border-[#BDBDBD] flex flex-col items-center justify-center gap-1 text-[11px] text-gray-500`}>
            <Loader2 size={18} className="animate-spin" />
            {u.progress}%
            <div className="absolute bottom-0 left-0 h-1 bg-[#111] transition-all" style={{ width: `${u.progress}%` }} />
          </div>
        ))}

        {(multiple || (!images.length && !busy)) && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
            className={`${tile} rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1.5 text-[11px] text-center px-2 transition-colors ${
              dragOver ? 'border-[#111] bg-[#F5F5F5] text-[#111]' : 'border-[#D4D4D4] text-gray-500 hover:border-[#111] hover:text-[#111]'
            }`}
          >
            <ImagePlus size={20} strokeWidth={1.5} />
            {multiple ? 'Thêm ảnh' : 'Bấm hoặc kéo ảnh vào đây'}
          </button>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gray-500">
        {!multiple && images.length > 0 && !busy && (
          <button type="button" onClick={() => inputRef.current?.click()} className="font-medium text-[#111] underline underline-offset-2">Đổi ảnh khác</button>
        )}
        <span>JPG, PNG, WebP · tối đa {MAX_MB} MB{multiple ? ' · có thể chọn nhiều ảnh, kéo thả vào ô' : ''}</span>
        <button type="button" onClick={() => setShowLink((v) => !v)} className="inline-flex items-center gap-1 hover:text-[#111]">
          <Link2 size={12} /> Dán link ảnh
        </button>
      </div>
      {showLink && (
        <div className="mt-2 flex gap-2">
          <input value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }}
            placeholder="https://..." className="input-field flex-1 text-sm" />
          <button type="button" onClick={addLink} className="px-4 rounded-xl bg-[#111] text-white text-xs font-semibold">Thêm</button>
        </div>
      )}

      <input ref={inputRef} type="file" accept={ACCEPT} multiple={multiple} hidden
        onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }} />
    </div>
  );
}

function IconBtn({ label, onClick, disabled, danger, children }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
      className={`h-6 w-6 rounded-full flex items-center justify-center bg-white text-[#111] disabled:opacity-30 ${danger ? 'hover:bg-red-500 hover:text-white' : 'hover:bg-[#111] hover:text-white'}`}>
      {children}
    </button>
  );
}
