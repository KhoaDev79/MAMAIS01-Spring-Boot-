"use client";
import Link from 'next/link';;
import Logo from '../ui/Logo.jsx';

const Footer = () => {
  const currentYear = new Date().getFullYear();
  const socials = ['Facebook', 'Instagram', 'TikTok'];

  return (
    <footer className="bg-white" style={{ borderTop: '1px solid #E5E5E5' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-6 md:pt-16 md:pb-6">
        <div className="flex flex-col md:flex-row gap-0 md:gap-12 divide-y md:divide-y-0 divide-[#E5E5E5]">
          
          {/* Brand */}
          <div className="md:w-1/4 py-8 md:py-0">
            <Link href="/" className="inline-block mb-4">
              <Logo variant="dark" size="sm" />
            </Link>
            <p className="text-[11px] tracking-wider text-[#6B6B6B] uppercase">
              STREETWEAR. MADE FOR EVERYDAY STRESS.
            </p>
            <div className="flex items-center mt-6 text-[#6B6B6B] text-[11px] uppercase tracking-wider">
              {socials.map((social, idx) => (
                <div key={social} className="flex items-center">
                  <a href="#" className="hover:text-[#111] transition-colors duration-150">
                    {social}
                  </a>
                  {idx < socials.length - 1 && <span className="mx-3">·</span>}
                </div>
              ))}
            </div>
          </div>

          {/* Navigation */}
          <div className="md:w-1/4 py-8 md:py-0">
            <h4 className="text-[10px] font-medium text-[#111] uppercase tracking-widest mb-4">Navigation</h4>
            <ul className="flex flex-col">
              {[
                { to: '/', label: 'Home' },
                { to: '/shop', label: 'Shop' },
                { to: '/auth', label: 'Account' },
              ].map((link) => (
                <li key={link.to}>
                  <Link href={link.to} className="block py-2 text-xs text-[#6B6B6B] hover:text-[#111] uppercase tracking-wider transition-colors duration-150">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div className="md:w-1/4 py-8 md:py-0">
            <h4 className="text-[10px] font-medium text-[#111] uppercase tracking-widest mb-4">Contact</h4>
            <ul className="space-y-4">
              <li>
                <span className="text-[10px] uppercase tracking-widest text-[#6B6B6B] block mb-1">
                  Address:
                </span>
                <span className="text-xs text-[#111] leading-relaxed">
                  496/32/15 Dương Quảng Hàm<br />
                  Phường An Nhơn, Quận Gò Vấp<br />
                  TP.HCM
                </span>
              </li>
              <li>
                <span className="text-[10px] uppercase tracking-widest text-[#6B6B6B] block mb-1">
                  Hotline:
                </span>
                <a href="tel:+84387466222" className="text-xs text-[#111] hover:text-[#6B6B6B] transition-colors duration-150">
                  +84 387 466 222
                </a>
              </li>
            </ul>
          </div>

          {/* Newsletter */}
          <div className="md:w-1/4 py-8 md:py-0">
            <h4 className="text-[10px] font-medium text-[#111] uppercase tracking-widest mb-4">Newsletter</h4>
            <p className="text-[10px] text-[#6B6B6B] uppercase tracking-wider mb-4">Subscribe for exclusive updates</p>
            <div className="flex flex-col gap-3">
              <input
                type="email"
                placeholder="EMAIL ADDRESS"
                className="bg-transparent border-0 border-b border-[#E5E5E5] px-0 py-2 text-xs text-[#111] uppercase tracking-widest placeholder-[#D4D4D4] focus:outline-none focus:border-[#111] focus:ring-0 transition-colors"
              />
              <button className="bg-[#111] text-white text-[10px] uppercase tracking-widest font-medium px-6 py-3 mt-2 hover:bg-[#333] transition-colors duration-150">
                SUBSCRIBE
              </button>
            </div>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="mt-6 pt-6 text-center" style={{ borderTop: '1px solid #E5E5E5' }}>
          <p className="text-[10px] text-[#6B6B6B] uppercase tracking-wider">
            &copy; {currentYear} MAMAIS01. ALL RIGHTS RESERVED.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
