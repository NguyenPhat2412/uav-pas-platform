package com.uav.platform.dao;

import com.uav.platform.dao.base.IGenericDao;
import com.uav.platform.entity.McpApiKey;
import com.uav.platform.enums.McpPortalScope;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface IMcpApiKeyDao extends IGenericDao<Long, McpApiKey> {
    Optional<McpApiKey> findByKeyHash(String keyHash);

    List<McpApiKey> findByUserIdAndPortalOrderByCreatedAtDescIdDesc(
            Long userId, McpPortalScope portal);

    List<McpApiKey> findByUserIdOrderByCreatedAtDescIdDesc(Long userId);

    List<McpApiKey> findAllByOrderByCreatedAtDescIdDesc();

    int touch(Long id, LocalDateTime now, LocalDateTime threshold);
}
