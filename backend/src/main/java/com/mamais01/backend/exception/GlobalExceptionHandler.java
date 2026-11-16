package com.mamais01.backend.exception;

import com.mamais01.backend.common.web.RequestIdFilter;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import java.util.LinkedHashMap;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.Map;
import java.util.stream.Collectors;

/**
 * Global exception handler.
 * Returns error responses in the same format as the Next.js backend:
 * { "message": "error description" }
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String, String>> handleApiException(ApiException ex) {
        return ResponseEntity
                .status(ex.getStatus())
                .body(Map.of("message", ex.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> handleValidation(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().stream()
                .map(FieldError::getDefaultMessage)
                .collect(Collectors.joining(", "));
        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(Map.of("message", message));
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<Map<String, String>> handleAccessDenied(AccessDeniedException ex) {
        return ResponseEntity
                .status(HttpStatus.FORBIDDEN)
                .body(Map.of("message", "Not authorized as an admin"));
    }

    /** Đường dẫn / tài nguyên không tồn tại → 404 (trước đây rơi vào bộ bắt lỗi chung và trả nhầm 500). */
    @ExceptionHandler({NoResourceFoundException.class, NoHandlerFoundException.class})
    public ResponseEntity<Map<String, String>> handleNotFound(Exception ex) {
        return ResponseEntity
                .status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy đường dẫn"));
    }

    // ---------------- Lỗi do dữ liệu người gửi (4xx): báo rõ ràng, không lộ chi tiết kỹ thuật ----------------

    /** JSON sai định dạng / sai kiểu dữ liệu trong body. */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> handleUnreadableBody(HttpMessageNotReadableException ex) {
        return clientError(HttpStatus.BAD_REQUEST, "Dữ liệu gửi lên không hợp lệ", ex);
    }

    /** Tham số trên URL sai kiểu (ví dụ limit=abc) hoặc thiếu tham số bắt buộc. */
    @ExceptionHandler({MethodArgumentTypeMismatchException.class, MissingServletRequestParameterException.class})
    public ResponseEntity<Map<String, String>> handleBadParameter(Exception ex) {
        return clientError(HttpStatus.BAD_REQUEST, "Tham số không hợp lệ", ex);
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<Map<String, String>> handleMethodNotAllowed(HttpRequestMethodNotSupportedException ex) {
        return clientError(HttpStatus.METHOD_NOT_ALLOWED, "Phương thức không được hỗ trợ", ex);
    }

    /** File tải lên vượt giới hạn spring.servlet.multipart (100 MB) → báo rõ thay vì lỗi 500. */
    @ExceptionHandler(org.springframework.web.multipart.MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, String>> handleUploadTooLarge(org.springframework.web.multipart.MaxUploadSizeExceededException ex) {
        return clientError(HttpStatus.PAYLOAD_TOO_LARGE, "File quá lớn (ảnh tối đa 10 MB, video tối đa 100 MB)", ex);
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<Map<String, String>> handleMediaType(HttpMediaTypeNotSupportedException ex) {
        return clientError(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Định dạng dữ liệu không được hỗ trợ", ex);
    }

    /** Khóa lạc quan (@Version): bản ghi vừa bị người khác sửa → báo xung đột thay vì ghi đè âm thầm. */
    @ExceptionHandler(org.springframework.orm.ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<Map<String, String>> handleOptimisticLock(org.springframework.orm.ObjectOptimisticLockingFailureException ex) {
        return clientError(HttpStatus.CONFLICT, "Dữ liệu vừa được thay đổi ở nơi khác, vui lòng tải lại trang và thử lại", ex);
    }

    private ResponseEntity<Map<String, String>> clientError(HttpStatus status, String message, Exception ex) {
        log.debug("Yêu cầu không hợp lệ ({}): {}", status.value(), ex.getMessage());
        return ResponseEntity.status(status).body(Map.of("message", message));
    }

    // ---------------- Lỗi bất ngờ của server (5xx) ----------------

    /**
     * Lỗi không lường trước: ghi log đầy đủ (kèm mã truy vết qua MDC) cho người vận hành; người dùng chỉ nhận thông báo chung
     * + mã truy vết, KHÔNG nhận chi tiết kỹ thuật (câu lỗi SQL, tên class...) vì có thể bị lợi dụng để tấn công.
     */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, String>> handleGeneral(Exception ex, HttpServletRequest request) {
        String requestId = MDC.get(RequestIdFilter.MDC_KEY);
        log.error("Lỗi không mong muốn tại {} {}", request.getMethod(), request.getRequestURI(), ex);
        Map<String, String> body = new LinkedHashMap<>();
        body.put("message", "Đã xảy ra lỗi, vui lòng thử lại");
        if (requestId != null) body.put("requestId", requestId); // khách gửi mã này khi báo lỗi để tra log
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(body);
    }
}
