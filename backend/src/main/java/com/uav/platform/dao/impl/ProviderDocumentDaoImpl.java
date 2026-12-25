package com.uav.platform.dao.impl;

import com.uav.platform.dao.IProviderDocumentDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.ProviderDocument;
import com.uav.platform.enums.ProviderDocumentStatus;
import com.uav.platform.enums.ProviderDocumentType;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public class ProviderDocumentDaoImpl extends HibernateGenericDao<Long, ProviderDocument>
        implements IProviderDocumentDao {

    public ProviderDocumentDaoImpl(final EntityManager entityManager) {
        super(ProviderDocument.class, entityManager);
    }

    @Override
    public List<ProviderDocument> findByProviderIdOrderByCreatedAtDesc(Long providerId) {
        return hql("select e from ProviderDocument e left join fetch e.mediaAsset where e.provider.id = :providerId order by e.createdAt desc")
                .setParameter("providerId", providerId)
                .getResultList();
    }

    @Override
    public List<ProviderDocument> findByProviderIdInOrderByCreatedAtDesc(
            Collection<Long> providerIds) {
        if (isEmpty(providerIds)) return List.of();
        return hql("select e from ProviderDocument e left join fetch e.mediaAsset where e.provider.id in :providerIds order by e.createdAt desc")
                .setParameter("providerIds", providerIds)
                .getResultList();
    }

    @Override
    public Optional<ProviderDocument> findByIdAndProviderId(Long id, Long providerId) {
        return hql("select e from ProviderDocument e left join fetch e.mediaAsset where e.id = :id and e.provider.id = :providerId")
                .setParameter("id", id)
                .setParameter("providerId", providerId)
                .uniqueResultOptional();
    }

    @Override
    public boolean existsByMediaAssetId(Long mediaAssetId) {
        if (mediaAssetId == null) return false;
        Long count =
                currentSession()
                        .createQuery(
                                "select count(e.id) from ProviderDocument e where e.mediaAsset.id = :mediaAssetId",
                                Long.class)
                        .setParameter("mediaAssetId", mediaAssetId)
                        .uniqueResult();
        return count != null && count > 0;
    }

    @Override
    public List<ProviderDocument> findApprovedExpiringBetween(LocalDate from, LocalDate until) {
        // Licences and registrations belong to one pilot or drone each, so a newer paper of those
        // types does not replace an older one.
        return hql("select e from ProviderDocument e join fetch e.provider p join fetch p.user"
                        + " where e.status = :approved and e.expiresOn between :from and :until"
                        + " and (e.documentType in :perItemTypes or not exists ("
                        + "select 1 from ProviderDocument n where n.provider = e.provider"
                        + " and n.documentType = e.documentType and n.status <> :rejected"
                        + " and n.expiresOn > e.expiresOn)) order by e.expiresOn")
                .setParameter("approved", ProviderDocumentStatus.APPROVED)
                .setParameter("rejected", ProviderDocumentStatus.REJECTED)
                .setParameter(
                        "perItemTypes",
                        List.of(
                                ProviderDocumentType.PILOT_CERTIFICATE,
                                ProviderDocumentType.UAV_REGISTRATION))
                .setParameter("from", from)
                .setParameter("until", until)
                .getResultList();
    }
}
