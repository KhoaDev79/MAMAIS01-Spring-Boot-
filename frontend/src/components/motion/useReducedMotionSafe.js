"use client";
import { useReducedMotion } from 'framer-motion';
import { useHasMounted } from '@/hooks/useHasMounted';

/**
 * "Giảm chuyển động" an toàn cho SSR: server và lần hydrate đầu luôn là false (bản có hiệu ứng) để HTML khớp nhau,
 * sau khi gắn vào trình duyệt mới trả về đúng cài đặt của máy. Dùng thay cho useReducedMotion của framer-motion
 * ở mọi component đổi cấu trúc / style theo cài đặt này (tránh lỗi hydration mismatch).
 */
export default function useReducedMotionSafe() {
  const reduce = useReducedMotion();
  const mounted = useHasMounted();
  return mounted && Boolean(reduce);
}
