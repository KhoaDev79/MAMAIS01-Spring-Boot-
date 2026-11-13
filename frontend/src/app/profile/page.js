import RequireAuth from '@/components/RequireAuth';
import ProfilePage from '@/components/pages/ProfilePage';

export const metadata = {
  title: 'MAMAIS01 - Hồ sơ',
};

export default function Page() {
  return (
    <RequireAuth>
      <ProfilePage />
    </RequireAuth>
  );
}
