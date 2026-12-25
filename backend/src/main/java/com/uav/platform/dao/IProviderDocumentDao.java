package com.uav.platform.dao;

import com.uav.platform.dao.base.IGenericDao;
import com.uav.platform.entity.ProviderDocument;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface IProviderDocumentDao extends IGenericDao<Long, ProviderDocument> {
    List<ProviderDocument> findByProviderIdOrderByCreatedAtDesc(Long providerId);

    List<ProviderDocument> findByProviderIdInOrderByCreatedAtDesc(Collection<Long> providerIds);

    Optional<ProviderDocument> findByIdAndProviderId(Long id, Long providerId);

    /** Approved papers expiring in the range, minus those a newer paper of the type replaces. */
    List<ProviderDocument> findApprovedExpiringBetween(LocalDate from, LocalDate until);

    boolean existsByMediaAssetId(Long mediaAssetId);
}
