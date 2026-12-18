package com.uav.platform.service.impl;

import com.uav.platform.dao.ISystemConfigurationDao;
import com.uav.platform.dao.ISystemConfigurationHistoryDao;
import com.uav.platform.dto.record.CachedSettingValue;
import com.uav.platform.dto.request.UpdateConfigurationRequest;
import com.uav.platform.dto.response.PublicSiteInfoResponse;
import com.uav.platform.dto.response.SystemConfigurationHistoryResponse;
import com.uav.platform.dto.response.SystemConfigurationResponse;
import com.uav.platform.entity.SystemConfiguration;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.SystemConfigMapper;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.SystemConfigService;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;

@Service
@Transactional
public class SystemConfigServiceImpl implements SystemConfigService {

    private static final long CACHE_TTL_NANOS = 5_000_000_000L;

    private final ISystemConfigurationDao configDao;
    private final SystemConfigMapper systemConfigMapper;
    private final ISystemConfigurationHistoryDao historyDao;
    private final AuditLogService auditLogService;
    private final ConcurrentHashMap<String, CachedSettingValue> valueCache =
            new ConcurrentHashMap<>();

    public SystemConfigServiceImpl(ISystemConfigurationDao configDao) {
        this(
                configDao,
                org.mapstruct.factory.Mappers.getMapper(SystemConfigMapper.class),
                null,
                null);
    }

    @Autowired
    public SystemConfigServiceImpl(
            ISystemConfigurationDao configDao,
            SystemConfigMapper systemConfigMapper,
            @Autowired(required = false) ISystemConfigurationHistoryDao historyDao,
            @Autowired(required = false) AuditLogService auditLogService) {
        this.configDao = configDao;
        this.systemConfigMapper = systemConfigMapper;
        this.historyDao = historyDao;
        this.auditLogService = auditLogService;
    }

    @Override
    @Transactional(readOnly = true)
    public List<SystemConfigurationResponse> listAll() {
        return configDao.findAll().stream()
                .filter(c -> !isProtectedSecretKey(c.getConfigKey()))
                .sorted(Comparator.comparing(SystemConfiguration::getConfigKey))
                .map(systemConfigMapper::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public SystemConfigurationResponse getByKey(String key) {
        rejectProtectedKey(key);
        return systemConfigMapper.toResponse(find(key));
    }

    @Override
    @Transactional(readOnly = true)
    public String valueOrDefault(String key, String fallback) {
        if (key == null) return fallback;
        long now = System.nanoTime();
        CachedSettingValue cached = valueCache.get(key);
        if (cached != null && now < cached.expiresAtNanos()) {
            return cached.value();
        }
        var found = configDao.findByConfigKey(key).map(SystemConfiguration::getConfigValue);
        if (found.isPresent()) {
            valueCache.put(key, new CachedSettingValue(found.get(), now + CACHE_TTL_NANOS));
            return found.get();
        }
        valueCache.remove(key);
        return fallback;
    }

    private SystemConfiguration find(String key) {
        return configDao
                .findByConfigKey(key)
                .orElseThrow(() -> SystemException.notFound("Config key not found: " + key));
    }

    private void validateRate(String value) {
        try {
            var rate = new java.math.BigDecimal(value);
            // VND has no minor unit: whole đồng only, so invoices and bank transfers can match.
            // NUMERIC(14,2) must represent the largest supported planned duration (24 hours).
            if (rate.signum() <= 0
                    || rate.stripTrailingZeros().scale() > 0
                    || rate.multiply(java.math.BigDecimal.valueOf(24))
                                    .compareTo(new java.math.BigDecimal("999999999999.99"))
                            > 0) throw new NumberFormatException();
        } catch (NumberFormatException ex) {
            throw SystemException.badRequest(
                            "Giá theo giờ phải là số đồng nguyên dương (không có phần lẻ) trước khi bật tính phí.",
                            "BILLING_HOURLY_RATE_INVALID")
                    .at("configValue");
        }
    }

    @Override
    public SystemConfigurationResponse update(
            String key, UpdateConfigurationRequest request, Authentication auth) {
        rejectProtectedKey(key);
        SystemConfiguration cfg = find(key);
        String requested = request.configValue();

        // Dedicated billing rules run first so their established messages are preserved.
        if ("billing.auto_generate_invoice".equals(key)) {
            if (requested == null || !java.util.Set.of("true", "false").contains(requested.trim()))
                throw SystemException.badRequest(
                                "Giá trị bật/tắt phải là true hoặc false.",
                                "SETTING_INVALID_BOOLEAN")
                        .at("configValue");
            if ("true".equals(requested.trim()))
                validateRate(valueOrDefault("billing.hourly_rate_vnd", ""));
        }
        if ("billing.hourly_rate_vnd".equals(key))
            validateRate(requested == null ? "" : requested.trim());

        String value = SystemConfigurationOperations.validate(cfg, requested);
        String actor = auth != null ? auth.getName() : "ADMIN";
        String previous = cfg.getConfigValue();
        boolean changed = !Objects.equals(previous, value);

        cfg.setConfigValue(value);
        if (request.description() != null) {
            cfg.setDescription(request.description());
        }
        cfg.setUpdatedBy(actor);
        SystemConfiguration saved = configDao.save(cfg);
        valueCache.put(key, new CachedSettingValue(value, System.nanoTime() + CACHE_TTL_NANOS));

        if (changed) {
            if (historyDao != null)
                historyDao.save(SystemConfigurationOperations.history(key, previous, value, actor));
            if (auditLogService != null)
                auditLogService.record(
                        null,
                        actor,
                        AuditAction.UPDATE,
                        "SYSTEM_CONFIGURATION",
                        key,
                        "SETTING_CHANGED");
        }
        return systemConfigMapper.toResponse(saved);
    }

    @Override
    public void updateProtected(String key, String value, String description, Authentication auth) {
        SystemConfiguration cfg = find(key);
        String actor = auth != null ? auth.getName() : "ADMIN";
        String next = value == null ? "" : value.trim();
        boolean changed = !Objects.equals(cfg.getConfigValue(), next);
        cfg.setConfigValue(next);
        if (description != null) {
            cfg.setDescription(description);
        }
        cfg.setUpdatedBy(actor);
        configDao.save(cfg);
        valueCache.put(key, new CachedSettingValue(next, System.nanoTime() + CACHE_TTL_NANOS));
        if (changed && auditLogService != null) {
            auditLogService.record(
                    null,
                    actor,
                    AuditAction.UPDATE,
                    "SYSTEM_CONFIGURATION",
                    key,
                    "PROTECTED_SETTING_CHANGED");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<SystemConfigurationHistoryResponse> history(String key, int limit) {
        rejectProtectedKey(key);
        find(key);
        if (historyDao == null) return List.of();
        int size = Math.max(1, Math.min(limit, 200));
        return historyDao
                .findByConfigKeyOrderByChangedAtDescIdDesc(key, PageRequest.of(0, size))
                .stream()
                .map(systemConfigMapper::toHistoryResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public PublicSiteInfoResponse publicSiteInfo() {
        Map<String, String> values = new LinkedHashMap<>();
        for (SystemConfiguration c : configDao.findByPublicSettingTrueOrderByConfigKeyAsc()) {
            if (c.isPublicSetting()
                    && !isProtectedSecretKey(c.getConfigKey())
                    && c.getConfigValue() != null
                    && !c.getConfigValue().isBlank())
                values.put(c.getConfigKey(), c.getConfigValue());
        }
        return new PublicSiteInfoResponse(
                values.get("contact.dispatch_hotline"),
                values.get("contact.zalo_phone"),
                values.get("contact.email"),
                values.get("contact.address"),
                java.util.Collections.unmodifiableMap(values));
    }

    static boolean isProtectedSecretKey(String key) {
        if (key == null) return false;
        String lower = key.trim().toLowerCase(java.util.Locale.ROOT);
        return lower.startsWith("storage.google_oauth_")
                || lower.contains("_secret")
                || lower.endsWith("_enc")
                || lower.endsWith(".secret");
    }

    private static void rejectProtectedKey(String key) {
        if (isProtectedSecretKey(key)) {
            throw SystemException.forbidden(
                    "Khóa cấu hình bảo mật không được phép truy cập qua API cấu hình chung.",
                    "CONFIG_KEY_PROTECTED");
        }
    }
}
