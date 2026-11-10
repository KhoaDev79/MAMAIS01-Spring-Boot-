import Link from 'next/link';

const LINK_CLASS = 'underline font-medium hover:text-gray-600';

/** Hiển thị markdown đơn giản trong câu trả lời của AI: **đậm** và [link](url) */
export function renderMarkdown(text, onNavigate) {
  const tokens = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return tokens.map((token, i) => {
    const bold = token.match(/^\*\*([^*]+)\*\*$/);
    if (bold) return <strong key={i}>{bold[1]}</strong>;

    const link = token.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link) {
      const [, label, href] = link;
      if (href.startsWith('/')) {
        return <Link key={i} href={href} className={LINK_CLASS} onClick={onNavigate}>{label}</Link>;
      }
      if (/^https?:\/\//.test(href)) {
        return <a key={i} href={href} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>{label}</a>;
      }
      return label; // bỏ qua các link không an toàn (javascript:, ...)
    }
    return token;
  });
}
