"use client";
import Link from 'next/link';;
import { motion } from 'framer-motion';

const NotFoundPage = () => (
  <div className="min-h-screen flex flex-col items-center justify-center text-center px-4">
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <p className="text-9xl font-bold gradient-text">404</p>
      <h1 className="text-2xl font-semibold text-white mt-4 mb-2">Trang không tồn tại</h1>
      <p className="text-black mb-8">Trang bạn đang tìm kiếm đã bị xóa hoặc không tồn tại.</p>
      <Link href="/" className="btn-primary">
        ← Về trang chủ
      </Link>
    </motion.div>
  </div>
);

export default NotFoundPage;
