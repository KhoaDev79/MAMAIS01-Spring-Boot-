import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { loginAPI, registerAPI, googleLoginAPI, getMeAPI, updateMeAPI, toggleWishlistAPI } from '@/api/authApi';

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
          set({ user: data.user, token: data.token, isLoading: false });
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
          set({ user: data.user, token: data.token, isLoading: false });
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
          return { success: false, message: error.response?.data?.message || 'Đăng ký thất bại' };
        }
      },

      // Logout action
      logout: () => {
        set({ user: null, token: null });
      },

      // Fetch fresh user data (role, wishlist...). Lỗi 401 đã được axios interceptor
      // xử lý đăng xuất; lỗi mạng/server thì giữ nguyên phiên hiện tại.
      fetchMe: async () => {
        try {
          const { data } = await getMeAPI();
          set({ user: data.user });
        } catch (error) {
          console.warn('fetchMe failed:', error?.message || error);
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
          return { success: false, message: error.response?.data?.message || 'Cập nhật thất bại' };
        }
      },

      // Toggle wishlist
      toggleWishlist: async (productId) => {
        try {
          const { data } = await toggleWishlistAPI(productId);
          set((state) => ({
            user: state.user ? { ...state.user, wishlist: data.wishlist } : null,
          }));
        } catch (error) {
          console.error('Wishlist toggle error:', error);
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
