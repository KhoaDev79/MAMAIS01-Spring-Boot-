package com.mamais01.backend.chatbot.service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Gợi ý câu tiếp theo dưới mỗi câu trả lời (khách bấm thay vì gõ).
 *
 * <p>AI được dặn kết thúc câu trả lời bằng 1 dòng đánh dấu {@code <<GỢI Ý: câu 1 | câu 2 | câu 3>>}. Dòng này KHÔNG
 * được gửi tới khách: khi stream, chỉ gửi phần chữ đứng trước {@code <<} ({@link #visiblePart}); khi xong, tách các câu
 * gợi ý ({@link #parse}) và gửi thành sự kiện riêng. AI quên dòng đánh dấu → gợi ý dự phòng theo công cụ vừa dùng.
 */
public final class ChatSuggestions {

    public static final String MARKER = "<<";
    static final int MAX = 3;
    static final int MAX_LENGTH = 60;
    private static final Pattern BLOCK = Pattern.compile("<<\\s*G[ỢO]I\\s*[ÝY]\\s*:(.*?)(>>|$)",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE | Pattern.DOTALL);

    private ChatSuggestions() {
    }

    /**
     * Phần chữ được phép hiện cho khách (khi đang stream): mọi thứ trước dấu {@code <<}. Nếu chữ đang kết thúc bằng 1 dấu
     * {@code <} thì tạm giữ lại (có thể là nửa đầu của {@code <<} ở gói tiếp theo).
     */
    public static String visiblePart(CharSequence raw) {
        String s = raw.toString();
        int i = s.indexOf(MARKER);
        if (i >= 0) return s.substring(0, i);
        return s.endsWith("<") ? s.substring(0, s.length() - 1) : s;
    }

    /** Các câu gợi ý trong dòng đánh dấu (đã làm sạch: bỏ ngoặc kép / gạch đầu dòng, bỏ trùng, tối đa 3, mỗi câu ≤ 60 ký tự). */
    public static List<String> parse(CharSequence raw) {
        Matcher m = BLOCK.matcher(raw);
        if (!m.find()) return List.of();
        Set<String> out = new LinkedHashSet<>();
        for (String part : m.group(1).split("\\|")) {
            String q = part.replaceAll("[\\r\\n]+", " ").trim()
                    .replaceAll("^[-•*\\d.)\\s]+", "")
                    .replaceAll("^[\"“'«]+|[\"”'»]+$", "")
                    .trim();
            if (q.length() >= 2 && q.length() <= MAX_LENGTH && out.stream().noneMatch(x -> x.equalsIgnoreCase(q))) out.add(q);
            if (out.size() == MAX) break;
        }
        return List.copyOf(out);
    }

    /** Gợi ý dự phòng theo công cụ AI vừa dùng (khi AI không ghi dòng gợi ý). */
    public static List<String> fallback(Set<String> toolsUsed, boolean loggedIn) {
        return fallback(toolsUsed, loggedIn, false);
    }

    /** Như trên; `english` = khách dùng website bằng tiếng Anh → gợi ý bằng tiếng Anh. */
    public static List<String> fallback(Set<String> toolsUsed, boolean loggedIn, boolean english) {
        if (english) return fallbackEnglish(toolsUsed, loggedIn);
        List<String> out = new ArrayList<>();
        Set<String> tools = toolsUsed == null ? Set.of() : toolsUsed;
        if (tools.contains("searchProducts") || tools.contains("findProductsByNeed") || tools.contains("getProductDetails")) {
            out.add("Tư vấn size cho mình");
            out.add("Còn mẫu nào tương tự không?");
            out.add("Có mã giảm giá nào không?");
        } else if (tools.contains("getMyOrders") || tools.contains("trackOrder")) {
            out.add("Khi nào đơn được giao?");
            out.add("Mình muốn đổi địa chỉ giao hàng");
            out.add("Liên hệ nhân viên");
        } else if (tools.contains("getMyMembership")) {
            out.add("Gợi ý sản phẩm bán chạy");
            out.add(loggedIn ? "Chiết khấu có dùng chung mã được không?" : "Đăng ký tài khoản thế nào?");
        } else if (tools.contains("checkCoupon")) {
            out.add("Mã này dùng cho sản phẩm nào?");
            out.add("Hạng thành viên của tôi");
        } else {
            out.add("Sản phẩm bán chạy nhất");
            out.add(loggedIn ? "Tra cứu đơn hàng của mình" : "Tra cứu đơn hàng");
        }
        return out.stream().limit(MAX).toList();
    }

    private static List<String> fallbackEnglish(Set<String> toolsUsed, boolean loggedIn) {
        List<String> out = new ArrayList<>();
        Set<String> tools = toolsUsed == null ? Set.of() : toolsUsed;
        if (tools.contains("searchProducts") || tools.contains("findProductsByNeed") || tools.contains("getProductDetails")) {
            out.add("Help me choose a size");
            out.add("Any similar styles?");
            out.add("Are there any coupon codes?");
        } else if (tools.contains("getMyOrders") || tools.contains("trackOrder")) {
            out.add("When will my order arrive?");
            out.add("I want to change my delivery address");
            out.add("Talk to staff");
        } else if (tools.contains("getMyMembership")) {
            out.add("Show me best sellers");
            out.add(loggedIn ? "Can I combine it with a coupon?" : "How do I create an account?");
        } else if (tools.contains("checkCoupon")) {
            out.add("Which products does this code apply to?");
            out.add("My membership tier");
        } else {
            out.add("Best-selling products");
            out.add(loggedIn ? "Track my orders" : "Track my order");
        }
        return out.stream().limit(MAX).toList();
    }
}
