/** Kiểu chữ dùng chung cho trang Quyền riêng tư (bản tiếng Việt và tiếng Anh). */
export const H2 = ({ id, children }) => (
  <h2 id={id} className="scroll-mt-28 text-[12px] sm:text-[15px] uppercase tracking-[0.02em] text-[#111] pt-10 mb-4">{children}</h2>
);
export const P = ({ children }) => <p className="text-[12px] sm:text-[14px] leading-[1.75] text-[#3A3A3A] mb-4">{children}</p>;
export const UL = ({ children }) => <ul className="list-disc pl-5 mb-4 space-y-2 text-[12px] sm:text-[14px] leading-[1.75] text-[#3A3A3A]">{children}</ul>;
export const B = ({ children }) => <b className="font-medium text-[#111]">{children}</b>;
