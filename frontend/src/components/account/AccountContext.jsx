"use client";
import { createContext, useCallback, useContext } from 'react';
import { getMembershipAPI } from '@/api/membershipApi';
import { useAsyncData } from '@/hooks/useAsyncData';

const AccountContext = createContext(null);

/** Nạp thẻ thành viên 1 lần cho cả khung tài khoản (thẻ ở cột trái + trang "Khách hàng thân thiết" dùng chung). */
export function AccountProvider({ children }) {
  const load = useCallback(() => getMembershipAPI().then(({ data }) => data.membership), []);
  const { data, error, isLoading, reload } = useAsyncData(load);
  return (
    <AccountContext.Provider value={{ membership: data, membershipError: error, membershipLoading: isLoading && !data, reloadMembership: reload }}>
      {children}
    </AccountContext.Provider>
  );
}

export const useAccount = () => useContext(AccountContext);
