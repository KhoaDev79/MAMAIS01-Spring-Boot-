"use client";
import React, { useEffect } from 'react';
import { Gift, Clock, ShieldCheck, Heart } from 'lucide-react';

const AboutPage = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-white text-black pt-[80px] pb-20">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Top Image Banner */}
        <div className="w-full relative overflow-hidden mb-12 mt-4 group">
          <img
            src="https://res.cloudinary.com/bziesgty/image/upload/v1783202310/STRESSMAMA-MEMBERSHIP-POLICY_HA%CC%A3NG_THE%CC%89_2_ysmo2j.png"
            alt="About Banner"
            className="w-full h-auto object-contain transition-transform duration-700 group-hover:scale-105"
          />
        </div>

        {/* Content */}
        <div className="space-y-8 text-sm md:text-base leading-relaxed text-gray-800">

          <p className="font-medium text-black">
            Xin chào, mình là Minh Khoa — người đứng sau trang này. Cảm ơn bạn đã ghé thăm!
          </p>

          <p>
            Mình lập ra chỗ này với một mong muốn rất đơn giản: giúp các bạn yêu thích Stressmama có thể sở hữu sản phẩm chính hãng với mức giá dễ chịu nhất, mà không cần phải "săn sale" hay lo lắng về nguồn gốc hàng hóa.
          </p>

          <h2 className="text-xl font-bold text-black uppercase tracking-wide mt-12 mb-4">
            Câu chuyện bắt đầu như thế nào?
          </h2>

          <p>
            Sau thời gian dài gắn bó và mua sắm trực tiếp từ Stressmama, mình được hãng công nhận là thành viên hạng MAMA — hạng thẻ thành viên cao cấp nhất trong hệ thống. Đây không phải danh xưng tự phong, mà là kết quả từ sự tin tưởng và đồng hành lâu dài với thương hiệu.
          </p>

          <p>
            Và mình nghĩ, thay vì giữ những đặc quyền đó cho riêng mình, tại sao không chia sẻ lại cho mọi người?
          </p>

          {/* Placeholder Image 1 */}
          <div className="my-10 w-full relative overflow-hidden group">
            <img
              src="https://res.cloudinary.com/bziesgty/image/upload/v1783202336/STRESSMAMA-MEMBERSHIP-POLICY_HA%CC%A3NG_THE%CC%89_1_mesa88.png"
              alt="Hạng thẻ MAMA"
              className="w-full h-auto object-contain transition-transform duration-700 group-hover:scale-105"
            />
          </div>

          <h2 className="text-xl font-bold text-black uppercase tracking-wide mt-12 mb-6">
            Vậy bạn nhận được gì khi mua hàng ở đây?
          </h2>

          <div className="space-y-6">
            <div>
              <h3 className="font-bold text-black flex items-center gap-2 mb-2">
                <Gift size={20} strokeWidth={1.5} className="text-black" /> Giá tốt hơn tới 15%
              </h3>
              <p>
                Nhờ hạng thẻ VIP, mình được chiết khấu 15% trên mọi đơn hàng từ Stressmama — và mình chuyển thẳng phần ưu đãi này đến bạn, không giữ lại gì cho riêng mình.
              </p>
            </div>

            <div>
              <h3 className="font-bold text-black flex items-center gap-2 mb-2">
                <Clock size={20} strokeWidth={1.5} className="text-black" /> Có hàng sớm hơn, không lo cháy hàng
              </h3>
              <p>
                Quyền Early Access giúp mình tiếp cận các sản phẩm mới, bản giới hạn trước khi ra mắt đại trà — nên bạn luôn có cơ hội sở hữu hàng hot trước khi hết hàng.
              </p>
            </div>

            <div>
              <h3 className="font-bold text-black flex items-center gap-2 mb-2">
                <ShieldCheck size={20} strokeWidth={1.5} className="text-black" /> 100% chính hãng, yên tâm tuyệt đối
              </h3>
              <p>
                Không hàng trôi nổi, không qua trung gian không rõ nguồn gốc. Mọi sản phẩm đều được đặt trực tiếp từ hệ thống chính thức của Stressmama.
              </p>
            </div>
          </div>



          <h2 className="text-xl font-bold text-black uppercase tracking-wide mt-12 mb-4">
            Tại sao mọi người chọn mua ở đây?
          </h2>

          <p>
            Với mình, mỗi đơn hàng không chỉ là một giao dịch, mà là một lời cảm ơn nho nhỏ dành cho sự tin tưởng của bạn. Vì vậy mình luôn cố gắng đóng gói cẩn thận, tư vấn nhiệt tình, và minh bạch từ giá cả đến nguồn gốc sản phẩm.
          </p>

          <p>
            Nếu bạn đang tìm một nơi mua Stressmama chính hãng, giá tốt, và yên tâm — hy vọng đây sẽ là điểm dừng chân phù hợp. <Heart size={16} className="inline text-black fill-black ml-1 -mt-0.5" />
          </p>

          <p className="pt-4">
            Cảm ơn bạn đã đọc đến đây, và hẹn gặp bạn ở những đơn hàng sắp tới nhé!
          </p>

          <p className="font-black text-lg mt-8">
            — Minh Khoa
          </p>

        </div>
      </div>
    </div>
  );
};

export default AboutPage;
