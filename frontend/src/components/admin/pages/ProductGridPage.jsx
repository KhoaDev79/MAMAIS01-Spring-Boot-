"use client";
import { useState } from 'react';
import AdminHeader from '@/components/admin/components/AdminHeader';
import ShopLayoutEditor from '@/components/admin/components/ShopLayoutEditor';
import PageLayoutEditor from '@/components/admin/components/PageLayoutEditor';
import SiteImagesPanel from '@/components/admin/components/SiteImagesPanel';

const TABS = [
  ['layout', 'Bố cục trang Shop'], ['the-new', 'Bố cục The New'], ['home', 'Bố cục Trang chủ'],
  ['images', 'Ảnh Menu · Đăng nhập · Trợ giúp'],
];
const PAGE_TABS = ['the-new', 'home'];

const ProductGridPage = () => {
  // 'layout' = xếp bố cục trang Shop · 'the-new' / 'home' = xếp bố cục trang nội dung · 'images' = ảnh menu, đăng nhập, trợ giúp (tồn kho: trang riêng Admin → Tồn kho)
  const [tab, setTab] = useState('layout');

  return (
    <div className="flex-1 overflow-auto bg-white">
      <AdminHeader title="Product Grid" />
      <div className="p-8 max-w-[1600px] mx-auto">
        <div className="flex flex-wrap gap-x-6 gap-y-2 mb-8" style={{ borderBottom: '1px solid #E5E5E5' }} role="tablist">
          {TABS.map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`pb-3 text-xs uppercase tracking-normal transition-colors ${tab === k ? 'text-[#111] font-medium border-b-2 border-[#111] -mb-px' : 'text-[#6B6B6B] hover:text-[#111]'}`}>
              {label}
            </button>
          ))}
        </div>
        {tab === 'layout' ? <ShopLayoutEditor /> : PAGE_TABS.includes(tab) ? <PageLayoutEditor key={tab} page={tab} /> : <SiteImagesPanel />}
      </div>
    </div>
  );
};

export default ProductGridPage;
