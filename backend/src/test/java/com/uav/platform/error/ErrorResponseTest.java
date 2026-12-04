package com.uav.platform.error;

import static org.junit.jupiter.api.Assertions.*;

import com.uav.platform.common.dto.response.ErrorResponse;
import com.uav.platform.enums.*;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

@DisplayName("ErrorResponse Record Unit Tests")
class ErrorResponseTest {

    @Test
    @DisplayName("Should support full constructor")
    void errorResponse_FullConstructor() {
        LocalDateTime fixedTime = LocalDateTime.now();
        ErrorResponse response =
                new ErrorResponse(fixedTime, 400, "Bad Request", "Invalid input", "/api/v1/test");

        assertEquals(400, response.status());
        assertEquals("Bad Request", response.error());
        assertEquals("Invalid input", response.message());
        assertEquals("/api/v1/test", response.path());
        assertEquals(fixedTime, response.timestamp());
    }
}
