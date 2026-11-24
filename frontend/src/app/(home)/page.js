import HomePage from '@/components/pages/HomePage';
import { fetchBackendFresh } from '@/lib/serverApi';

export const metadata = {
  title: 'MAMAÉ Atelier',
};

export default async function Page() {
  // bố cục tải sẵn ở server → video bìa + banner có ngay trong HTML (null = chưa xếp; lỗi → trình duyệt tự tải)
  const data = await fetchBackendFresh('/page-layouts/home');
  return <HomePage initialLayout={data ? data.layout ?? null : undefined} />;
}
