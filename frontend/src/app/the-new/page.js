import StoryPage from '@/components/pages/StoryPage';
import { fetchBackendFresh } from '@/lib/serverApi';

export const metadata = {
  title: 'The New — MAMAÉ Atelier',
  description: 'The MAMAÉ Atelier lookbook and the stories behind our new collections.',
};

export default async function Page() {
  // bố cục tải sẵn ở server → ảnh bìa có ngay trong HTML (null = chưa xếp; lỗi → trình duyệt tự tải)
  const data = await fetchBackendFresh('/page-layouts/the-new');
  return <StoryPage initialLayout={data ? data.layout ?? null : undefined} />;
}
