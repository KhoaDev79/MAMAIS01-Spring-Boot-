package com.mamais01.backend.chatbot.service;

import com.mamais01.backend.chatbot.config.ChatbotProperties;
import com.mamais01.backend.chatbot.dto.ChatEvent;
import com.mamais01.backend.chatbot.dto.ChatRequest;
import com.mamais01.backend.chatbot.dto.OrderCard;
import com.mamais01.backend.chatbot.dto.ProductCard;
import com.mamais01.backend.chatbot.tools.ShopTools;
import com.mamais01.backend.model.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import com.mamais01.backend.chatbot.knowledge.KnowledgeBaseService;
import com.mamais01.backend.tracking.TrackingService;
import reactor.core.publisher.SignalType;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.vectorstore.QuestionAnswerAdvisor;
import org.springframework.ai.chat.prompt.PromptTemplate;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.google.genai.GoogleGenAiChatOptions;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Flux;

import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Function;

/**
 * Luồng xử lý 1 câu hỏi của khách:
 *  1. Dựng prompt: system prompt (vai trò, quy tắc, chính sách, bối cảnh khách) + lịch sử hội thoại.
 *  2. Gọi Gemini qua Spring AI ChatClient, kèm danh sách tool (ShopTools).
 *  3. Spring AI tự xử lý vòng lặp tool: AI yêu cầu gọi tool → chạy method Java → gửi kết quả lại cho AI.
 *  4. Stream từng đoạn chữ về frontend; sau đó gửi thẻ sản phẩm / đơn hàng / liên hệ.
 *  5. Model chính lỗi (quá tải, hết quota, treo) trước khi trả chữ → tự chuyển sang model dự phòng.
 */
@Service
public class ChatbotService {

    private static final Logger log = LoggerFactory.getLogger(ChatbotService.class);
    private static final int MAX_CARDS = 6;
    private static final List<String> CONTACT_MARKERS = List.of("](/contact)", "387 466 222", "CONTACT@MAMAIS01.COM");

    private final ChatClient chatClient;
    private final ShopTools shopTools;
    private final ChatPromptBuilder promptBuilder;
    private final ChatbotProperties props;

    /**
     * Mẫu prompt RAG: câu hỏi của khách + các mục chính sách liên quan do Vector Database tìm ra.
     * Không dùng mẫu mặc định của Spring AI vì mẫu đó bắt AI từ chối mọi câu không có trong tài liệu,
     * kể cả câu hỏi về sản phẩm / đơn hàng (vốn phải trả lời bằng tool).
     */
    private static final PromptTemplate RAG_PROMPT_TEMPLATE = new PromptTemplate("""
            {query}

            [TÀI LIỆU CHÍNH SÁCH CỦA SHOP: hệ thống tự tra cứu các mục liên quan nhất tới câu hỏi trên, có thể không liên quan]
            ---------------------
            {question_answer_context}
            ---------------------
            Câu hỏi về vận chuyển, thanh toán, đổi trả, hủy đơn, cửa hàng, liên hệ: CHỈ trả lời dựa trên tài liệu chính sách ở trên.
            Thông tin không có trong tài liệu hoặc ghi "CHƯA CÓ THÔNG TIN": nói rõ là chưa có thông tin và gọi contactSupport.
            Câu hỏi về sản phẩm, giá, size, tồn kho, mã giảm giá, đơn hàng: bỏ qua tài liệu chính sách và dùng công cụ.
            """);

    private final QuestionAnswerAdvisor ragAdvisor; // null khi RAG tắt
    private final KnowledgeBaseService knowledgeBase;
    private final TrackingService trackingService;

    public ChatbotService(ObjectProvider<ChatClient.Builder> chatClientBuilder, ShopTools shopTools,
                          ChatPromptBuilder promptBuilder, ChatbotProperties props, KnowledgeBaseService knowledgeBase,
                          TrackingService trackingService) {
        // Không có builder khi chưa cấu hình GEMINI_API_KEY (xem ChatbotEnvironmentPostProcessor)
        ChatClient.Builder builder = chatClientBuilder.getIfAvailable();
        this.chatClient = builder == null ? null : builder.build();
        if (chatClient == null) log.warn("[chatbot] Chưa cấu hình GEMINI_API_KEY → chatbot tạm tắt.");
        this.shopTools = shopTools;
        this.promptBuilder = promptBuilder;
        this.props = props;
        this.knowledgeBase = knowledgeBase;
        this.trackingService = trackingService;
        // RAG: trước khi gọi AI, tìm các mục chính sách liên quan trong Vector Database và gắn vào câu hỏi
        this.ragAdvisor = knowledgeBase.isEnabled()
                ? QuestionAnswerAdvisor.builder(knowledgeBase.policyStore())
                        .searchRequest(SearchRequest.builder().build()) // top-K và bộ lọc "policy" đặt trong policyStore
                        .promptTemplate(RAG_PROMPT_TEMPLATE)
                        .build()
                : null;
    }

    public boolean isEnabled() {
        return chatClient != null;
    }

    /** Trả về null nếu yêu cầu hợp lệ, hoặc thông báo lỗi. */
    public String validate(ChatRequest request) {
        if (request == null || request.messages() == null) return "Thiếu nội dung tin nhắn.";
        List<Message> history = toMessages(request.messages());
        if (history.isEmpty() || !(history.get(history.size() - 1) instanceof UserMessage)) {
            return "Thiếu nội dung tin nhắn.";
        }
        return null;
    }

    public Flux<ChatEvent> chat(ChatRequest request, User user) {
        ChatTurnContext turn = new ChatTurnContext(user, sanitizeCart(request.cart()));
        turn.setLanguage(request.lang());
        List<Message> messages = new ArrayList<>();
        // Dùng SystemMessage thay vì .system(text) để Spring AI không coi dấu { } trong nội dung là biến template
        messages.add(new SystemMessage(promptBuilder.build(turn, ragAdvisor != null)));
        messages.addAll(toMessages(request.messages()));

        StringBuilder fullText = new StringBuilder();
        long startedAt = System.currentTimeMillis();
        boolean ragReady = ragAdvisor != null && knowledgeBase.isReady();
        AtomicBoolean failed = new AtomicBoolean(false);

        return streamWithFallback(messages, turn, 0, fullText)
                .concatWith(Flux.defer(() -> Flux.fromIterable(finalEvents(turn, fullText.toString()))))
                .onErrorResume(err -> {
                    log.error("[chatbot] Lỗi khi trả lời: {}", err.toString());
                    return Flux.just(ChatEvent.error(friendlyError(err)));
                })
                .doOnNext(event -> {
                    if ("error".equals(event.type())) failed.set(true);
                })
                // Thống kê vận hành cho trang Analytics (không lưu nội dung tin nhắn)
                .doFinally(signal -> recordResponse(request, user, turn, startedAt, ragReady,
                        failed.get(), signal == SignalType.CANCEL));
    }

    private void recordResponse(ChatRequest request, User user, ChatTurnContext turn, long startedAt,
                                boolean ragReady, boolean failed, boolean cancelled) {
        Map<String, Object> properties = new LinkedHashMap<>();
        properties.put("tools", List.copyOf(turn.toolsUsed()));
        properties.put("model", Objects.requireNonNullElse(turn.modelUsed(), ""));
        properties.put("fallback", turn.modelUsed() != null && !turn.modelUsed().equals(props.models().get(0)));
        properties.put("rag", ragReady);
        properties.put("error", failed);
        properties.put("cancelled", cancelled);
        properties.put("durationMs", System.currentTimeMillis() - startedAt);
        properties.put("productCards", turn.products().size());
        properties.put("suggestions", Objects.requireNonNullElse(turn.suggestionSource(), "none")); // ai | fallback | none
        ChatRequest.Tracking tracking = request.tracking();
        trackingService.recordServerEvent("chat_response", properties,
                tracking == null ? null : tracking.anonymousId(),
                tracking == null ? null : tracking.sessionId(),
                user == null ? null : user.getId());
    }

    // ---------- Gọi AI + chuyển model dự phòng ----------

    /**
     * Stream câu trả lời từ model thứ modelIndex. Nếu model lỗi (quá tải, hết quota, treo, hoặc
     * Gemini gửi chunk lỗi giữa chừng) và còn model dự phòng thì chuyển sang model dự phòng.
     * Nếu đã lỡ gửi một phần chữ, gửi sự kiện "reset" để giao diện xóa phần dở dang trước.
     */
    private Flux<ChatEvent> streamWithFallback(List<Message> messages, ChatTurnContext turn, int modelIndex,
                                               StringBuilder fullText) {
        String model = props.models().get(modelIndex);
        AtomicBoolean emitted = new AtomicBoolean(false);
        // Số ký tự ĐÃ GỬI cho khách: chỉ gửi phần đứng trước dòng gợi ý "<<GỢI Ý: …>>" (xem ChatSuggestions)
        java.util.concurrent.atomic.AtomicInteger sent = new java.util.concurrent.atomic.AtomicInteger();

        var request = chatClient.prompt()
                .messages(messages)
                .options(GoogleGenAiChatOptions.builder().model(model).build());
        if (ragAdvisor != null) request = request.advisors(ragAdvisor);

        return request
                .tools(shopTools)
                .toolContext(Map.of(ChatTurnContext.KEY, turn))
                .stream()
                .chatResponse()
                .doOnSubscribe(subscription -> turn.setModelUsed(model))
                .map(ChatbotService::textOf)
                .filter(text -> !text.isEmpty())
                // Không có dữ liệu mới trong N giây → coi như model bị treo
                .timeout(Duration.ofSeconds(props.timeoutSeconds()))
                .doOnNext(text -> {
                    emitted.set(true);
                    fullText.append(text);
                })
                .map(text -> {
                    String visible = ChatSuggestions.visiblePart(fullText);
                    String delta = visible.length() > sent.get() ? visible.substring(sent.get()) : "";
                    sent.set(Math.max(sent.get(), visible.length()));
                    return delta;
                })
                .filter(delta -> !delta.isEmpty())
                .map(ChatEvent::text)
                .onErrorResume(err -> {
                    boolean hasFallback = modelIndex + 1 < props.models().size();
                    if (!hasFallback) return Flux.error(err);
                    log.warn("[chatbot] Model {} lỗi ({}), chuyển sang {}", model, shortError(err), props.models().get(modelIndex + 1));
                    Flux<ChatEvent> retry = Flux.defer(() -> streamWithFallback(messages, turn, modelIndex + 1, fullText));
                    if (!emitted.get()) return retry;
                    fullText.setLength(0);
                    return Flux.concat(Flux.just(ChatEvent.reset()), retry);
                });
    }

    private static String textOf(ChatResponse response) {
        if (response == null || response.getResult() == null || response.getResult().getOutput() == null) return "";
        return Objects.requireNonNullElse(response.getResult().getOutput().getText(), "");
    }

    // ---------- Thẻ hiển thị sau câu trả lời ----------

    private List<ChatEvent> finalEvents(ChatTurnContext turn, String rawText) {
        List<ChatEvent> events = new ArrayList<>();
        // Chữ khách thấy (bỏ dòng gợi ý) dùng để chọn thẻ sản phẩm / đơn; dòng gợi ý tách thành sự kiện riêng
        String fullText = ChatSuggestions.visiblePart(rawText).stripTrailing();

        // Chỉ hiện thẻ của những sản phẩm mà AI thực sự nhắc tới
        // Tên gốc (bỏ màu) chỉ dùng khi không có mẫu khác cùng tên gốc, tránh hiện cả các màu không được nhắc tới
        Map<String, Long> baseNameCount = turn.products().stream()
                .collect(java.util.stream.Collectors.toMap(ProductCard::id, p -> baseName(p.name()), (a, b) -> a))
                .values().stream()
                .collect(java.util.stream.Collectors.groupingBy(Function.identity(), java.util.stream.Collectors.counting()));
        List<ProductCard> products = pickMentioned(turn.products(), fullText, ProductCard::id, p -> {
            String base = baseName(p.name());
            boolean uniqueBase = !base.isEmpty() && baseNameCount.getOrDefault(base, 0L) == 1;
            return List.of(nullToEmpty(p.slug()), nullToEmpty(p.name()), uniqueBase ? base : "");
        });
        if (!products.isEmpty()) events.add(ChatEvent.products(products));

        // Đơn hàng: ưu tiên đơn được nhắc mã; nếu chỉ tìm được 1 đơn thì luôn hiện
        List<OrderCard> orders = pickMentioned(turn.orders(), fullText, OrderCard::id, o -> List.of(o.code()));
        if (orders.isEmpty() && turn.orders().size() == 1) orders = List.copyOf(turn.orders());
        if (!orders.isEmpty()) events.add(ChatEvent.orders(orders));

        // Hiện thẻ liên hệ khi AI gọi contactSupport, hoặc khi câu trả lời hướng khách tới trang Liên hệ / hotline / email
        if (turn.contactRequested() || CONTACT_MARKERS.stream().anyMatch(fullText::contains)) events.add(ChatEvent.contact());

        if (fullText.isBlank() && events.isEmpty()) {
            events.add(ChatEvent.error("AI chưa trả lời được câu này. Bạn thử hỏi lại theo cách khác nhé!"));
            return events;
        }

        List<String> suggestions = ChatSuggestions.parse(rawText);
        if (suggestions.isEmpty()) suggestions = ChatSuggestions.fallback(turn.toolsUsed(), turn.isLoggedIn(), turn.english());
        turn.setSuggestionSource(ChatSuggestions.parse(rawText).isEmpty() ? "fallback" : "ai");
        events.add(ChatEvent.suggestions(suggestions));
        return events;
    }

    private static <T> List<T> pickMentioned(List<T> items, String text, Function<T, String> idOf,
                                             Function<T, List<String>> keywords) {
        String lower = text.toLowerCase();
        Map<String, T> unique = new LinkedHashMap<>();
        items.forEach(item -> unique.putIfAbsent(idOf.apply(item), item));
        return unique.values().stream()
                .filter(item -> keywords.apply(item).stream()
                        .anyMatch(k -> !k.isBlank() && lower.contains(k.toLowerCase())))
                .limit(MAX_CARDS)
                .toList();
    }

    // ---------- Chuẩn hóa dữ liệu đầu vào ----------

    private List<Message> toMessages(List<ChatRequest.Message> raw) {
        List<ChatRequest.Message> recent = raw.size() > props.maxHistory()
                ? raw.subList(raw.size() - props.maxHistory(), raw.size())
                : raw;
        List<Message> result = new ArrayList<>();
        for (ChatRequest.Message m : recent) {
            if (m == null || m.content() == null || m.content().isBlank()) continue;
            String content = m.content().length() > props.maxMessageLength()
                    ? m.content().substring(0, props.maxMessageLength())
                    : m.content();
            if ("assistant".equals(m.role())) {
                if (!result.isEmpty()) result.add(new AssistantMessage(content)); // lượt đầu phải là của khách
            } else {
                result.add(new UserMessage(content));
            }
        }
        return result;
    }

    private static List<ChatRequest.CartItem> sanitizeCart(ChatRequest.Cart cart) {
        if (cart == null || cart.items() == null) return List.of();
        return cart.items().stream()
                .filter(Objects::nonNull)
                .limit(20)
                .map(i -> new ChatRequest.CartItem(
                        truncate(nullToEmpty(i.name()), 120),
                        truncate(nullToEmpty(i.size()), 10),
                        Math.max(0, Math.min(99, i.qty() == null ? 0 : i.qty())),
                        Math.max(0, i.price() == null ? 0 : i.price())))
                .toList();
    }

    // ---------- Thông báo lỗi ----------

    private static String friendlyError(Throwable err) {
        String msg = shortError(err).toLowerCase();
        if (msg.contains("429") || msg.contains("quota") || msg.contains("resource_exhausted")) {
            return "Đã đạt giới hạn tin nhắn miễn phí của AI. Vui lòng đợi 1-2 phút rồi thử lại nhé!";
        }
        if (msg.contains("503") || msg.contains("500") || msg.contains("unavailable")
                || msg.contains("overloaded") || msg.contains("timeout")) {
            return "AI đang quá tải. Vui lòng thử lại sau ít phút!";
        }
        return "Đã xảy ra lỗi khi xử lý. Vui lòng thử lại.";
    }

    private static String shortError(Throwable err) {
        Throwable root = err;
        StringBuilder sb = new StringBuilder();
        while (root != null) {
            sb.append(root.getClass().getSimpleName()).append(": ").append(root.getMessage()).append(" | ");
            root = root.getCause() == root ? null : root.getCause();
        }
        String s = sb.toString();
        return s.length() > 300 ? s.substring(0, 300) : s;
    }

    /** Tên sản phẩm bỏ phần màu phía sau " - " (AI hay viết tắt như vậy), chỉ dùng khi đủ dài để tránh nhận nhầm. */
    private static String baseName(String name) {
        if (name == null || !name.contains(" - ")) return "";
        String base = name.substring(0, name.indexOf(" - ")).trim();
        return base.length() >= 12 ? base : "";
    }

    private static String nullToEmpty(String s) {
        return s == null ? "" : s;
    }

    private static String truncate(String s, int max) {
        return s.length() > max ? s.substring(0, max) : s;
    }
}
