import { renderMarkdown } from './markdown';
import ChatProductCard from './ChatProductCard';
import ChatOrderCard from './ChatOrderCard';
import ChatContactCard from './ChatContactCard';

/** 1 tin nhắn trong khung chat: bong bóng chữ + các thẻ đi kèm */
export default function ChatMessage({ message, onNavigate }) {
  const isUser = message.role === 'user';

  return (
    <div data-chat-message className={`flex flex-col gap-2 ${isUser ? 'items-end' : 'items-start'}`}>
      {message.content && (
        <div
          className={`max-w-[85%] rounded-[20px] px-4 py-2.5 text-[13px] sm:text-[14px] leading-relaxed whitespace-pre-wrap break-words ${
            isUser
              ? 'bg-[#111] text-white rounded-br-md'
              : 'bg-[#F4F4F4] text-[#111] rounded-bl-md'
          }`}
        >
          {isUser ? message.content : renderMarkdown(message.content, onNavigate)}
        </div>
      )}

      {message.products?.length > 0 && (
        <div className="w-full flex gap-2 overflow-x-auto pb-1 snap-x">
          {message.products.map((p) => (
            <div key={p.id} className="snap-start flex">
              <ChatProductCard product={p} onNavigate={onNavigate} />
            </div>
          ))}
        </div>
      )}

      {message.orders?.length > 0 && (
        <div className="w-[85%] flex flex-col gap-2">
          {message.orders.map((o) => (
            <ChatOrderCard key={o.id} order={o} onNavigate={onNavigate} />
          ))}
        </div>
      )}

      {message.contact && (
        <div className="w-[85%]">
          <ChatContactCard />
        </div>
      )}
    </div>
  );
}
