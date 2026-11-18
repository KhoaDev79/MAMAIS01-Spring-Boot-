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
        try {
          const { data } = await getMeAPI();
          if (data?.user) set({ user: data.user });
        } catch { /* giữ hồ sơ rút gọn */ }
      },

      // Fetch fresh user data
      fetchMe: async () => {
        try {
          const { data } = await getMeAPI();
          set({ user: data.user });
        } catch {
          set({ user: null, token: null });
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

export default useAuthStore;
