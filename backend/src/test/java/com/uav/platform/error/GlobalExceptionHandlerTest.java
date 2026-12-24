package com.uav.platform.error;

import static org.junit.jupiter.api.Assertions.*;

import com.uav.platform.common.dto.response.ErrorResponse;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpInputMessage;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.http.converter.HttpMessageNotWritableException;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.BindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;

import java.io.IOException;

class GlobalExceptionHandlerTest {

    private GlobalExceptionHandler exceptionHandler;
    private MockHttpServletRequest request;

    @BeforeEach
    void setUp() {
        exceptionHandler = new GlobalExceptionHandler();
        request = new MockHttpServletRequest();
        request.setRequestURI("/api/v1/test");
    }

    @Test
    void handleSystemException_ReturnsCorrectStatusAndBody() {
        SystemException ex = SystemException.conflict("Data already exists");
        ResponseEntity<ErrorResponse> response =
                exceptionHandler.handleSystemException(ex, request);

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("Data already exists", response.getBody().message());
        assertEquals(409, response.getBody().status());
        assertEquals("/api/v1/test", response.getBody().path());
    }

    @Test
    void handleGenericException_ReturnsInternalServerError() {
        Exception ex = new RuntimeException("Unexpected error");
        ResponseEntity<ErrorResponse> response =
                exceptionHandler.handleGenericException(ex, request);

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(500, response.getBody().status());
    }

    @Test
    void handleGenericException_ClientAbortReturnsNoBodyButOutboundResetsStay500() {
        Exception brokenPipe =
                new HttpMessageNotWritableException(
                        "Could not write JSON",
                        new AsyncRequestNotUsableException(
                                "ServletOutputStream failed to write: java.io.IOException: Broken pipe"));
        assertNull(exceptionHandler.handleGenericException(brokenPipe, request));

        Exception upstreamReset =
                new ResourceAccessException("I/O error", new IOException("Connection reset"));
        assertEquals(
                HttpStatus.INTERNAL_SERVER_ERROR,
                exceptionHandler.handleGenericException(upstreamReset, request).getStatusCode());
    }

    @Test
    void handleValidationException_ReturnsBadRequestWithFieldErrors() {
        BindingResult bindingResult = new BeanPropertyBindingResult(new Object(), "target");
        bindingResult.addError(new FieldError("target", "email", "must not be blank"));
        MethodArgumentNotValidException ex =
                new MethodArgumentNotValidException(null, bindingResult);

        ResponseEntity<ErrorResponse> response =
                exceptionHandler.handleValidationException(ex, request);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(400, response.getBody().status());
        // The message is the first field's own text; the field name travels in fields for the
        // client.
        assertEquals("must not be blank", response.getBody().message());
        assertEquals("must not be blank", response.getBody().fields().get("email"));
        assertEquals("/api/v1/test", response.getBody().path());
    }

    @Test
    void handleMalformedJson_ReturnsBadRequestWithCode() {
        HttpMessageNotReadableException ex =
                new HttpMessageNotReadableException(
                        "Unexpected character", (HttpInputMessage) null);
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleMalformedJson(ex, request);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("MALFORMED_JSON_REQUEST", response.getBody().code());
        assertEquals(400, response.getBody().status());
    }

    @Test
    void handleParameterException_ReturnsBadRequestWithCode() {
        MissingServletRequestParameterException ex =
                new MissingServletRequestParameterException("stationId", "Long");
        ResponseEntity<ErrorResponse> response =
                exceptionHandler.handleParameterException(ex, request);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("INVALID_REQUEST_PARAMETER", response.getBody().code());
        assertFalse(response.getBody().message().contains("Long"));
        assertTrue(response.getBody().message().contains("stationId"));
    }

    @Test
    void handleMethodNotSupported_Returns405() {
        ResponseEntity<ErrorResponse> response =
                exceptionHandler.handleMethodNotSupported(
                        new org.springframework.web.HttpRequestMethodNotSupportedException(
                                "DELETE"),
                        request);

        assertEquals(HttpStatus.METHOD_NOT_ALLOWED, response.getStatusCode());
        assertEquals("METHOD_NOT_ALLOWED", response.getBody().code());
    }

    @Test
    void handleDataIntegrityViolation_NumericOverflowIsBadRequest() {
        DataIntegrityViolationException ex =
                new DataIntegrityViolationException(
                        "x", new RuntimeException("ERROR: numeric field overflow"));
        ResponseEntity<ErrorResponse> response =
                exceptionHandler.handleDataIntegrityViolation(ex, request);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("VALUE_OUT_OF_RANGE", response.getBody().code());
    }

    @Test
    void handleDataIntegrityViolation_ReturnsConflictWithoutLeakingSql() {
        DataIntegrityViolationException ex =
                new DataIntegrityViolationException(
                        "Duplicate entry 'ST-01' for key 'stations.uk_code'");
        ResponseEntity<ErrorResponse> response =
                exceptionHandler.handleDataIntegrityViolation(ex, request);

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("DATA_INTEGRITY_CONFLICT", response.getBody().code());
        assertFalse(response.getBody().message().contains("uk_code"));
    }

    @Test
    void normalize_PreservesVietnameseCharactersAsAsciiWords() {
        SystemException ex = SystemException.badRequest("Họ tên không được vượt quá 100 ký tự.");
        assertEquals("HO_TEN_KHONG_DUOC_VUOT_QUA_100_KY_TU", ex.getCode());
    }

    @Test
    void handleConflictState_PreservesDomainErrorCodeWhenUppercase() {
        ResponseEntity<ErrorResponse> response =
                exceptionHandler.handleConflictState(
                        new IllegalStateException("MISSION_INVALID_STATUS"), request);
        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("MISSION_INVALID_STATUS", response.getBody().code());
    }

    @Test
    void internalStateFailureIs500AndDoesNotLeakItsMessage() {
        // Used to come back as 409 "Failed to AES-decrypt entity attribute" with nothing logged.
        ResponseEntity<ErrorResponse> response =
                exceptionHandler.handleConflictState(
                        new IllegalStateException("Failed to AES-decrypt entity attribute"),
                        request);

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("INTERNAL_SERVER_ERROR", response.getBody().code());
        assertFalse(response.getBody().message().contains("AES"));
    }

    @Test
    void libraryArgumentErrorIs400WithoutEchoingClassNames() {
        ResponseEntity<ErrorResponse> response =
                exceptionHandler.handleBadArgument(
                        new IllegalArgumentException(
                                "No enum constant com.uav.platform.enums.MissionStatus.FLYING"),
                        request);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("INVALID_ARGUMENT", response.getBody().code());
        assertEquals("Invalid request", response.getBody().message());
    }

    @Test
    void argumentErrorCodeIsStillEchoed() {
        ResponseEntity<ErrorResponse> response =
                exceptionHandler.handleBadArgument(
                        new IllegalArgumentException("WEBHOOK_PAYLOAD_INVALID"), request);

        assertEquals("WEBHOOK_PAYLOAD_INVALID", response.getBody().code());
        assertEquals("WEBHOOK_PAYLOAD_INVALID", response.getBody().message());
    }
}
