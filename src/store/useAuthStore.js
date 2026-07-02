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
          return { success: false, message: error.response?.data?.message || 'Đăng nhập thất bại' };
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
          return { success: false, message: error.response?.data?.message || 'Đăng nhập Google thất bại' };
        }
      },

      // Register action
      register: async (userData) => {
        set({ isLoading: true });
        try {
          const { data } = await registerAPI(userData);
          set({ user: data.user, token: data.token, isLoading: false });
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
