package com.mamais01.backend.common.text;

import java.text.Normalizer;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Tìm kiếm tiếng Việt không phân biệt dấu / hoa thường: gõ "ao thun", "AO THUN" hay "áo thun" đều ra "Áo thun";
 * "dam" ra "Đầm".
 */
public final class VietnameseText {

    private VietnameseText() {
    }

    private static final Pattern MARKS = Pattern.compile("\\p{M}+");

    /** Mọi dạng có dấu của từng chữ cái gốc (chữ thường; chữ hoa được thêm khi dựng regex). */
    private static final Map<Character, String> VARIANTS = Map.of(
            'a', "aàáảãạăằắẳẵặâầấẩẫậ",
            'e', "eèéẻẽẹêềếểễệ",
            'i', "iìíỉĩị",
            'o', "oòóỏõọôồốổỗộơờớởỡợ",
            'u', "uùúủũụưừứửữự",
            'y', "yỳýỷỹỵ",
            'd', "dđ");

    /** Bỏ dấu + chữ thường: "Áo Thun ĐEN" → "ao thun den". null → null. */
    public static String fold(String s) {
        if (s == null) return null;
        String noMarks = MARKS.matcher(Normalizer.normalize(s, Normalizer.Form.NFD)).replaceAll("");
        return noMarks.replace('đ', 'd').replace('Đ', 'D').toLowerCase(Locale.ROOT);
    }

    /** {@code text} chứa {@code query} khi bỏ qua dấu và hoa thường. */
    public static boolean containsFolded(String text, String query) {
        if (text == null || query == null) return false;
        return fold(text).contains(fold(query));
    }

    /**
     * Regex (dùng cho MongoDB, kèm option "i") khớp {@code query} bất kể dấu / hoa thường. Ký tự đặc biệt của regex
     * được coi là chữ thường (gõ "(" hay "*" không gây lỗi).
     */
    public static String accentInsensitiveRegex(String query) {
        String folded = fold(query == null ? "" : query.trim());
        StringBuilder out = new StringBuilder();
        StringBuilder literal = new StringBuilder();
        for (char c : folded.toCharArray()) {
            String variants = VARIANTS.get(c);
            if (variants == null) {
                literal.append(c);
                continue;
            }
            if (!literal.isEmpty()) {
                out.append(Pattern.quote(literal.toString()));
                literal.setLength(0);
            }
            out.append('[').append(variants).append(variants.toUpperCase(Locale.ROOT)).append(']');
        }
        if (!literal.isEmpty()) out.append(Pattern.quote(literal.toString()));
        return out.toString();
    }
}
