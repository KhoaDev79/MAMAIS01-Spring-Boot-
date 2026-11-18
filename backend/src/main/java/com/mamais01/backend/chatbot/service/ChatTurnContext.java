package com.mamais01.backend.chatbot.service;

import com.mamais01.backend.chatbot.dto.ChatRequest;
import com.mamais01.backend.chatbot.dto.OrderCard;
import com.mamais01.backend.chatbot.dto.ProductCard;
import com.mamais01.backend.model.User;

import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Dữ liệu của 1 lượt chat, truyền cho các tool qua Spring AI ToolContext.
 *
 * Tool chạy trên thread khác thread của request, nên không dùng được SecurityContextHolder:
 * người dùng hiện tại được lấy ở controller rồi đặt vào đây.
 * Tool cũng ghi lại các sản phẩm / đơn hàng tìm được để hiển thị thành thẻ sau câu trả lời.
 */
public class ChatTurnContext {

    public static final String KEY = "chatTurn";

    private final User user;
    private final List<ChatRequest.CartItem> cartItems;
    private final double cartSubtotal;
    private final List<ProductCard> products = new CopyOnWriteArrayList<>();
    private final List<OrderCard> orders = new CopyOnWriteArrayList<>();
    private volatile boolean contactRequested;
    private final Set<String> toolsUsed = ConcurrentHashMap.newKeySet();
    private volatile String modelUsed;
    /** Khách đang xem website bằng tiếng Anh → AI trả lời tiếng Anh, gợi ý dự phòng tiếng Anh. */
    private volatile boolean english;

    public ChatTurnContext(User user, List<ChatRequest.CartItem> cartItems) {
        this.user = user;
        this.cartItems = cartItems == null ? List.of() : cartItems;
        this.cartSubtotal = this.cartItems.stream()
                .mapToDouble(i -> (i.price() == null ? 0 : i.price()) * (i.qty() == null ? 0 : i.qty()))
                .sum();
    }

    public User user() { return user; }
    public boolean isLoggedIn() { return user != null; }
    public List<ChatRequest.CartItem> cartItems() { return cartItems; }
    public double cartSubtotal() { return cartSubtotal; }
    public List<ProductCard> products() { return products; }
    public List<OrderCard> orders() { return orders; }
    public boolean contactRequested() { return contactRequested; }
    public void requestContact() { this.contactRequested = true; }
    public void recordTool(String name) { toolsUsed.add(name); }

    /** Nguồn gợi ý câu tiếp theo của lượt này: "ai" (AI tự đề xuất) hoặc "fallback" (theo công cụ đã dùng). */
    private volatile String suggestionSource;
    public void setSuggestionSource(String source) { this.suggestionSource = source; }
    public String suggestionSource() { return suggestionSource; }
    public Set<String> toolsUsed() { return toolsUsed; }
    public boolean english() { return english; }
    public void setLanguage(String lang) { this.english = "en".equalsIgnoreCase(lang); }
    public String modelUsed() { return modelUsed; }
    public void setModelUsed(String model) { this.modelUsed = model; }
}
