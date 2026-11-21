import { create } from 'zustand';
import { translate } from '@/i18n/translate';
import { persist } from 'zustand/middleware';
import { loginAPI, registerAPI, googleLoginAPI, getMeAPI, updateMeAPI, toggleWishlistAPI } from '@/api/authApi';
import useCartStore from '@/store/useCartStore';

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isLoading: false,

      // Login action
      login: async (credentials) => {
        set({ isLoading: true });
        try {
          const { data } = await loginAPI(credentials);
          set({ user: data.user, token: data.token });
          await get().loadProfile();
          set({ isLoading: false });
          return { success: true };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, message: error.response?.data?.message || 'Login failed' };
        }
      },

      // Google Login action
      googleLogin: async (credential) => {
        set({ isLoading: true });
        try {
          const { data } = await googleLoginAPI(credential);
          set({ user: data.user, token: data.token });
          await get().loadProfile();
          set({ isLoading: false });
          return { success: true };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, message: error.response?.data?.message || 'Google login failed' };
        }
      },

      // Register action
      register: async (userData) => {
        set({ isLoading: true });
        try {
          await registerAPI(userData);
          set({ isLoading: false });
          return { success: true };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, message: error.response?.data?.message || translate(document.documentElement.lang, 'auth.registerFail') };
        }
      },

      // Logout action
      logout: () => {
        set({ user: null, token: null });
        // Giỏ hàng lưu trên trình duyệt: đăng xuất thì xóa luôn (máy dùng chung không lộ giỏ của người trước)
        useCartStore.getState().clearCart();
        useCartStore.getState().closeCart();
      },

      /**
       * Đăng nhập chỉ trả hồ sơ RÚT GỌN (id, tên, email, quyền, avatar, wishlist) → tải hồ sơ đầy đủ
       * (địa chỉ đã lưu, số điện thoại, ngày sinh…). Lỗi mạng: giữ hồ sơ rút gọn, không đăng xuất.
       */
      loadProfile: async () => {
        const token = get().token;
        try {
          const { data } = await getMeAPI();
          // Đã đăng xuất / đổi tài khoản trong lúc chờ → bỏ kết quả (không "hồi sinh" hồ sơ người trước trên máy dùng chung)
          if (data?.user && token && get().token === token) set({ user: data.user });
        } catch { /* giữ hồ sơ rút gọn */ }
      },

      // Fetch fresh user data
      fetchMe: async () => {
        const token = get().token;
        try {
          const { data } = await getMeAPI();
          if (token && get().token === token) set({ user: data.user });
        } catch (error) {
          // Chỉ token bị từ chối (401) mới đăng xuất; lỗi mạng / server 5xx giữ phiên
          if (error?.response?.status === 401 && get().token === token) set({ user: null, token: null });
        }
      },

      // Update profile
      updateProfile: async (profileData) => {
        set({ isLoading: true });
        try {
          const { data } = await updateMeAPI(profileData);
          set({ user: data.user, isLoading: false });
          return { success: true };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, message: error.response?.data?.message || translate(document.documentElement.lang, 'account.updateFail') };
        }
      },

      // Toggle wishlist
      toggleWishlist: async (productId) => {
        try {
          const { data } = await toggleWishlistAPI(productId);
          set((state) => ({
            user: state.user ? { ...state.user, wishlist: data.wishlist } : null,
          }));
          return true;
        } catch (error) {
          console.error('Wishlist toggle error:', error);
          return false;
        }
      },

      // Computed helpers
      isAuthenticated: () => !!get().token,
      isAdmin: () => get().user?.role === 'admin',
      isInWishlist: (productId) =>
        get().user?.wishlist?.some((id) => id.toString() === productId.toString()) ?? false,
    }),
    {
      name: 'auth-store',
      partialize: (state) => ({ user: state.user, token: state.token }),
    }
  )
);

// Đăng nhập / đăng xuất ở tab khác → tab này cập nhật theo (localStorage dùng chung giữa các tab)
if (typeof window !== 'undefined') {
  // Khách vãng lai đăng nhập xong → thoát chế độ khách (nếu không, middleware vẫn chặn trang tài khoản / đơn hàng)
  useAuthStore.subscribe((state, prev) => {
    if (state.token && !prev.token && document.cookie.includes('guestMode=true')) {
      document.cookie = 'guestMode=; Max-Age=0; path=/';
    }
  });
  window.addEventListener('storage', (e) => {
    if (e.key === 'auth-store' || e.key === null) useAuthStore.persist.rehydrate();
  });
}

export default useAuthStore;
