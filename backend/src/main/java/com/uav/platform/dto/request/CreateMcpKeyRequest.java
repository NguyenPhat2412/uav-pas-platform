package com.uav.platform.dto.request;

import com.uav.platform.enums.McpPortalScope;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Creates a user-scoped personal API key & 1-click connect URL for Claude MCP clients. */
public record CreateMcpKeyRequest(
        @NotBlank(message = "Vui lòng nhập tên khóa MCP.")
                @Size(max = 120, message = "Tên khóa MCP tối đa 120 ký tự.")
                String name,
        @NotNull(message = "Vui lòng chọn cổng phạm vi cho khóa MCP.") McpPortalScope portal,
        @Min(value = 1, message = "Thời hạn tối thiểu 1 ngày.")
                @Max(value = 365, message = "Thời hạn tối đa 365 ngày.")
                Integer expiresInDays,
        List<String> allowedTools) {

    public CreateMcpKeyRequest(String name, McpPortalScope portal, Integer expiresInDays) {
        this(name, portal, expiresInDays, null);
    }
}
