package com.uav.platform.dao.impl;

import com.uav.platform.dao.IProviderPilotDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.ProviderPilot;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public class ProviderPilotDaoImpl extends HibernateGenericDao<Long, ProviderPilot>
        implements IProviderPilotDao {

    public ProviderPilotDaoImpl(final EntityManager entityManager) {
        super(ProviderPilot.class, entityManager);
    }

    @Override
    public List<ProviderPilot> findByProviderIdAndDeletedFalseOrderByCreatedAtDesc(
            Long providerId) {
        return withEntityGraph(
                        hql("select e from ProviderPilot e where e.provider.id = :providerId and e.deleted = false order by e.createdAt desc")
                                .setParameter("providerId", providerId),
                        "pilotUser",
                        "assignedUav")
                .getResultList();
    }

    @Override
    public Optional<ProviderPilot> findByIdAndProviderIdAndDeletedFalse(Long id, Long providerId) {
        return withEntityGraph(
                        hql("select e from ProviderPilot e where e.id = :id and e.provider.id = :providerId and e.deleted = false")
                                .setParameter("id", id)
                                .setParameter("providerId", providerId),
                        "pilotUser",
                        "assignedUav",
                        "provider")
                .uniqueResultOptional();
    }

    @Override
    public List<ProviderPilot> findByPilotUserIdAndDeletedFalse(Long pilotUserId) {
        return hql("select e from ProviderPilot e where e.pilotUser.id = :pilotUserId and e.deleted = false")
                .setParameter("pilotUserId", pilotUserId)
                .getResultList();
    }

    @Override
    public List<ProviderPilot> findWithLicenseExpiringBetween(LocalDate from, LocalDate until) {
        return hql("select e from ProviderPilot e join fetch e.provider p join fetch p.user where e.deleted = false and e.licenseExpiresOn between :from and :until order by e.licenseExpiresOn")
                .setParameter("from", from)
                .setParameter("until", until)
                .getResultList();
    }
}
