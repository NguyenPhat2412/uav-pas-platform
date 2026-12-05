package com.uav.platform.dto.record;

/** Typed projection for grouped {@code (entityId, count)} aggregate DAO queries. */
public record IdCountRow(Long id, Long count) {}
