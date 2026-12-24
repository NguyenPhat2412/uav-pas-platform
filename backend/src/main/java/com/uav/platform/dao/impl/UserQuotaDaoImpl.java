package com.uav.platform.dao.impl;

import com.uav.platform.dao.IUserQuotaDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.dto.record.NearLimitQuotaRow;
import com.uav.platform.dto.record.PlanUsageSummaryRow;
import com.uav.platform.entity.UserQuota;

import jakarta.persistence.EntityManager;
import jakarta.persistence.Tuple;

import org.hibernate.query.Query;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public class UserQuotaDaoImpl extends HibernateGenericDao<Long, UserQuota>
        implements IUserQuotaDao {

    public UserQuotaDaoImpl(final EntityManager entityManager) {
        super(UserQuota.class, entityManager);
    }

    @Override
    public Optional<UserQuota> findByUserId(Long userId) {
        return hql("select e from UserQuota e where e.user.id = :userId")
                .setParameter("userId", userId)
                .uniqueResultOptional();
    }

    @Override
    public void deleteByUserId(Long userId) {
        hqlMutation("delete from UserQuota e where e.user.id = :userId")
                .setParameter("userId", userId)
                .executeUpdate();
    }

    @Override
    public List<Long> dueForRollover(LocalDateTime now, Pageable pageable) {
        Query<Long> q =
                hql(
                                "select q.user.id from UserQuota q where q.cycleEnd is null or q.cycleEnd <= :now"
                                        + " or (q.planPaidUntil is not null and q.planPaidUntil <= :now) order by q.id",
                                Long.class)
                        .setParameter("now", now);
        if (pageable != null && pageable.isPaged()) {
            q.setFirstResult((int) pageable.getOffset());
            q.setMaxResults(pageable.getPageSize());
        }
        return q.getResultList();
    }

    @Override
    public List<PlanUsageSummaryRow> usageByPlan(
            LocalDateTime now, LocalDateTime soon, double nearLimitRatio) {
        return hql(
                        "select p.id, count(q),"
                                + " sum(case when p.price > 0 and q.planPaidUntil >= :now then 1 else 0 end),"
                                + " avg(case when q.flightHoursLimit > 0"
                                + " then q.flightHoursUsed * 100.0 / q.flightHoursLimit end),"
                                + " sum(case when q.flightHoursLimit > 0"
                                + " and q.flightHoursUsed >= q.flightHoursLimit * :nearLimitRatio then 1 else 0 end),"
                                + " sum(case when q.planPaidUntil >= :now and q.planPaidUntil <= :soon"
                                + " then 1 else 0 end)"
                                + " from UserQuota q join q.plan p group by p.id",
                        Tuple.class)
                .setParameter("now", now)
                .setParameter("soon", soon)
                .setParameter("nearLimitRatio", nearLimitRatio)
                .getResultList()
                .stream()
                .map(
                        t ->
                                new PlanUsageSummaryRow(
                                        t.get(0, Long.class),
                                        longVal(t.get(1)),
                                        longVal(t.get(2)),
                                        t.get(3) instanceof Number n ? n.doubleValue() : null,
                                        longVal(t.get(4)),
                                        longVal(t.get(5))))
                .toList();
    }

    @Override
    public List<NearLimitQuotaRow> nearLimit(double nearLimitRatio, Pageable pageable) {
        Query<Tuple> q =
                hql(
                                "select u.id, u.username, u.fullName, p.code, q.flightHoursUsed, q.flightHoursLimit"
                                        + " from UserQuota q join q.user u join q.plan p"
                                        + " where q.flightHoursLimit > 0 and q.flightHoursUsed >= q.flightHoursLimit * :nearLimitRatio"
                                        + " order by q.flightHoursUsed / q.flightHoursLimit desc, u.id",
                                Tuple.class)
                        .setParameter("nearLimitRatio", nearLimitRatio);
        if (pageable != null && pageable.isPaged()) {
            q.setFirstResult((int) pageable.getOffset());
            q.setMaxResults(pageable.getPageSize());
        }
        return q.getResultList().stream()
                .map(
                        t ->
                                new NearLimitQuotaRow(
                                        ((Number) t.get(0)).longValue(),
                                        t.get(1, String.class),
                                        t.get(2, String.class),
                                        t.get(3, String.class),
                                        ((Number) t.get(4)).doubleValue(),
                                        ((Number) t.get(5)).doubleValue()))
                .toList();
    }

    @Override
    public void syncPlanLimits(Long planId, double oldHours, double newHours, int newUavs) {
        hqlMutation(
                        "update UserQuota q set q.concurrentUavsLimit = :uavs where q.plan.id = :planId")
                .setParameter("uavs", newUavs)
                .setParameter("planId", planId)
                .executeUpdate();
        if (oldHours == newHours) return;
        hqlMutation(
                        "update UserQuota q set q.flightHoursLimit = :newHours"
                                + " where q.plan.id = :planId and q.flightHoursLimit = :oldHours")
                .setParameter("newHours", newHours)
                .setParameter("oldHours", oldHours)
                .setParameter("planId", planId)
                .executeUpdate();
    }

    private static long longVal(Object value) {
        return value instanceof Number n ? n.longValue() : 0L;
    }
}
