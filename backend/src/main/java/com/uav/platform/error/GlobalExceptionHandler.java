package com.uav.platform.error;

import com.uav.platform.common.constant.CoreConstants;
import com.uav.platform.common.dto.response.ErrorResponse;
import com.uav.platform.config.ApiRoutes;

import jakarta.servlet.http.HttpServletRequest;

import lombok.extern.slf4j.Slf4j;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {
    static final String INVALID_REQUEST = "Invalid request";

    @ExceptionHandler(SystemException.class)
    public ResponseEntity<ErrorResponse> handleSystemException(
            SystemException ex, HttpServletRequest request) {
        if (ex.getStatus().is5xxServerError()) {
            log.error("System exception occurred [{}]: {}", ex.getStatus(), ex.getMessage(), ex);
        } else {
            log.warn("System exception occurred [{}]: {}", ex.getStatus(), ex.getMessage());
        }
        return respond(
                ex.getStatus(),
                ex.getCode(),
                ex.getMessage(),
                request,
                ex.getField() == null ? null : Map.of(ex.getField(), ex.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidationException(
            MethodArgumentNotValidException ex, HttpServletRequest request) {
        String details =
                ex.getBindingResult().getFieldErrors().stream()
                        .map(err -> err.getField() + ": " + err.getDefaultMessage())
                        .collect(Collectors.joining("; "));
        log.warn("Validation failed: {}", details);
        // One message per field so the client can mark each input; an empty field reports
        // "required" rather than a
        // size or format rule it also fails.
        Map<String, String> fields = new LinkedHashMap<>();
        ex.getBindingResult()
                .getFieldErrors()
                .forEach(
                        err -> {
                            String text = ValidationMessages.vietnamese(err);
                            if ("NotBlank".equals(err.getCode()) || "NotNull".equals(err.getCode()))
                                fields.put(err.getField(), text);
                            else fields.putIfAbsent(err.getField(), text);
                        });
        String message = fields.isEmpty() ? details : fields.values().iterator().next();
        return respond(
                HttpStatus.BAD_REQUEST,
                "VALIDATION_ERROR",
                message,
                request,
                fields.isEmpty() ? null : fields);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> handleMalformedJson(
            HttpMessageNotReadableException ex, HttpServletRequest request) {
        log.warn("Malformed JSON request on {}: {}", request.getRequestURI(), ex.getMessage());
        if (ApiRoutes.Users.FULL_PROFILE.equals(request.getRequestURI())) {
            return respond(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_PROFILE_REQUEST",
                    "Thông tin hồ sơ không đúng định dạng.",
                    request);
        }
        return respond(
                HttpStatus.BAD_REQUEST,
                "MALFORMED_JSON_REQUEST",
                "Malformed or unreadable request payload.",
                request);
    }

    @ExceptionHandler({
        MethodArgumentTypeMismatchException.class,
        MissingServletRequestParameterException.class
    })
    public ResponseEntity<ErrorResponse> handleParameterException(
            Exception ex, HttpServletRequest request) {
        log.warn("Invalid request parameter on {}: {}", request.getRequestURI(), ex.getMessage());
        // The framework message names Java types; only the parameter name goes back to clients.
        String name =
                ex instanceof MethodArgumentTypeMismatchException mismatch
                        ? mismatch.getName()
                        : ((MissingServletRequestParameterException) ex).getParameterName();
        return respond(
                HttpStatus.BAD_REQUEST,
                "INVALID_REQUEST_PARAMETER",
                "Tham số '" + name + "' không hợp lệ hoặc bị thiếu.",
                request);
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorResponse> handleMethodNotSupported(
            HttpRequestMethodNotSupportedException ex, HttpServletRequest request) {
        return respond(
                HttpStatus.METHOD_NOT_ALLOWED,
                "METHOD_NOT_ALLOWED",
                "Phương thức " + ex.getMethod() + " không được hỗ trợ cho đường dẫn này.",
                request);
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<ErrorResponse> handleMediaTypeNotSupported(
            HttpMediaTypeNotSupportedException ex, HttpServletRequest request) {
        return respond(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                "UNSUPPORTED_MEDIA_TYPE",
                "Định dạng dữ liệu gửi lên không được hỗ trợ.",
                request);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorResponse> handleAccessDenied(
            AccessDeniedException ex, HttpServletRequest request) {
        return respond(
                HttpStatus.FORBIDDEN,
                "ACCESS_DENIED",
                "You do not have permission to access this resource",
                request);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorResponse> handleNoResourceFound(
            NoResourceFoundException ex, HttpServletRequest request) {
        return respond(
                HttpStatus.NOT_FOUND,
                "RESOURCE_NOT_FOUND",
                "The requested endpoint or resource does not exist.",
                request);
    }

    @ExceptionHandler(OptimisticLockingFailureException.class)
    public ResponseEntity<ErrorResponse> handleOptimisticLock(
            OptimisticLockingFailureException ex, HttpServletRequest request) {
        return respond(
                HttpStatus.CONFLICT,
                "OPTIMISTIC_LOCK_CONFLICT",
                "The resource changed while you were editing it. Reload and try again.",
                request);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorResponse> handleDataIntegrityViolation(
            DataIntegrityViolationException ex, HttpServletRequest request) {
        String detail = ex.getMostSpecificCause().getMessage();
        String lower = detail == null ? "" : detail.toLowerCase(Locale.ROOT);
        if (lower.contains("uk_users_phone_number")) {
            return handleSystemException(
                    SystemException.conflict(CoreConstants.PHONE_ALREADY_EXISTS), request);
        }
        if (lower.contains("uk_mission_bids_mission_provider")) {
            return respond(
                    HttpStatus.CONFLICT,
                    "DUPLICATE_MISSION_BID",
                    "Bạn đã gửi báo giá cho yêu cầu này. Vui lòng tải lại trang để cập nhật báo giá.",
                    request);
        }
        if (lower.contains("provider_profiles_user_id_key")
                || lower.contains("provider_profiles_slug_key")) {
            return respond(
                    HttpStatus.CONFLICT,
                    "PROVIDER_ALREADY_EXISTS",
                    "Hồ sơ đối tác đã tồn tại, vui lòng tải lại trang.",
                    request);
        }
        if (lower.contains("marketplace_listings_slug_key")) {
            return respond(
                    HttpStatus.CONFLICT,
                    "LISTING_SLUG_CONFLICT",
                    "Đường dẫn tin đăng bị trùng lặp khi lưu đồng thời, vui lòng thử lại.",
                    request);
        }
        if (lower.contains("serial_number")) {
            return respond(
                    HttpStatus.CONFLICT,
                    "DUPLICATE_SERIAL_NUMBER",
                    "Số serial thiết bị đã tồn tại trên hệ thống.",
                    request,
                    Map.of("serialNumber", "Số serial thiết bị đã tồn tại trên hệ thống."));
        }
        if (lower.contains("provider_payouts_code_key")) {
            return respond(
                    HttpStatus.CONFLICT,
                    "DUPLICATE_PAYOUT_CODE",
                    "Lệnh rút tiền đang được xử lý đồng thời, vui lòng thử lại.",
                    request);
        }
        if (lower.contains("numeric field overflow") || lower.contains("out of range")) {
            return respond(
                    HttpStatus.BAD_REQUEST,
                    "VALUE_OUT_OF_RANGE",
                    "Giá trị nhập vượt quá giới hạn cho phép. Vui lòng kiểm tra lại số lượng hoặc số tiền.",
                    request);
        }
        log.warn("Data integrity violation on {}", request.getRequestURI());
        return respond(
                HttpStatus.CONFLICT,
                "DATA_INTEGRITY_CONFLICT",
                "Dữ liệu bị xung đột hoặc đã tồn tại bản ghi trùng lặp. Vui lòng tải lại và thử lại.",
                request);
    }

    /**
     * Messages meant for users go through {@link SystemException#badRequest}. What still arrives here
     * comes from libraries (e.g. {@code Enum.valueOf} on bad input, "No enum constant com.uav...") so
     * only an error-code message is echoed; anything else gets a neutral text.
     */
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ErrorResponse> handleBadArgument(
            IllegalArgumentException ex, HttpServletRequest request) {
        log.warn("Bad argument on {}: {}", request.getRequestURI(), ex.getMessage());
        boolean code = isErrorCode(ex.getMessage());
        return respond(
                HttpStatus.BAD_REQUEST,
                code ? ex.getMessage() : "INVALID_ARGUMENT",
                code ? ex.getMessage() : INVALID_REQUEST,
                request);
    }

    /**
     * Domain rules throw {@code IllegalStateException("MISSION_INVALID_STATUS")}: an error code as the
     * message means a deliberate 409. Any other message (a cipher, serializer or missing-config
     * failure) is a server fault: 500 with the stack logged, and the internal text is not sent out.
     */
    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<ErrorResponse> handleConflictState(
            IllegalStateException ex, HttpServletRequest request) {
        if (isErrorCode(ex.getMessage())) {
            return respond(HttpStatus.CONFLICT, ex.getMessage(), ex.getMessage(), request);
        }
        return handleGenericException(ex, request);
    }

    @ExceptionHandler(NoHandlerFoundException.class)
    public ResponseEntity<ErrorResponse> handleNotFound(Exception ex, HttpServletRequest request) {
        return respond(
                HttpStatus.NOT_FOUND, "NOT_FOUND", "The requested resource was not found", request);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleGenericException(
            Exception ex, HttpServletRequest request) {
        if (isClientAbort(ex)) {
            // Nothing can be written back on a closed connection, so there is no body to return.
            log.debug("Client closed the connection mid-response: {}", ex.getMessage());
            return null;
        }
        log.error("Unhandled exception: ", ex);
        return respond(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "INTERNAL_SERVER_ERROR",
                CoreConstants.INTERNAL_SERVER_ERROR,
                request);
    }

    /**
     * The client went away (tab closed, request cancelled) while the response was being written. Only
     * the servlet's own write-failure types count, so a reset on an outbound call still returns 500.
     */
    static boolean isClientAbort(Throwable ex) {
        for (Throwable t = ex; t != null; t = t.getCause() == t ? null : t.getCause()) {
            if (t instanceof AsyncRequestNotUsableException
                    || "ClientAbortException".equals(t.getClass().getSimpleName())) {
                return true;
            }
        }
        return false;
    }

    private String resolveCode(String message, String defaultCode) {
        return isErrorCode(message) ? message : defaultCode;
    }

    private static boolean isErrorCode(String message) {
        return message != null && message.matches("[A-Z0-9_]+");
    }

    private ResponseEntity<ErrorResponse> respond(
            HttpStatus status, String code, String message, HttpServletRequest request) {
        return respond(status, code, message, request, null);
    }

    private ResponseEntity<ErrorResponse> respond(
            HttpStatus status,
            String code,
            String message,
            HttpServletRequest request,
            Map<String, String> fields) {
        return ResponseEntity.status(status)
                .body(
                        new ErrorResponse(
                                LocalDateTime.now(),
                                status.value(),
                                status.getReasonPhrase(),
                                code,
                                message,
                                request.getRequestURI(),
                                fields));
    }
}
