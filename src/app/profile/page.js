import ProfilePage from '@/components/pages/ProfilePage';
import PrivateRoute from '@/components/PrivateRoute';

export const metadata = {
  title: 'MAMAIS01 - Hồ sơ',
};

export default function Page() {
  return (
    <PrivateRoute>
      <ProfilePage />
    </PrivateRoute>
  );
}
