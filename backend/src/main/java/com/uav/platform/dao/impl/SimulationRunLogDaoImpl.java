package com.uav.platform.dao.impl;

import com.uav.platform.dao.ISimulationRunLogDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.SimulationRunLog;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class SimulationRunLogDaoImpl extends HibernateGenericDao<Long, SimulationRunLog>
        implements ISimulationRunLogDao {

    public SimulationRunLogDaoImpl(final EntityManager entityManager) {
        super(SimulationRunLog.class, entityManager);
    }

    @Override
    public List<SimulationRunLog> findTop25ByOrderByStartedAtDesc() {
        return hql("select e from SimulationRunLog e order by e.startedAt desc")
                .setMaxResults(25)
                .getResultList();
    }

    @Override
    public List<SimulationRunLog> findTop25ByUavIdOrderByStartedAtDesc(Long uavId) {
        return hql("select e from SimulationRunLog e where e.uavId = :uavId order by e.startedAt desc")
                .setParameter("uavId", uavId)
                .setMaxResults(25)
                .getResultList();
    }

    @Override
    public List<SimulationRunLog> findTop25ByMissionIdOrderByStartedAtDesc(Long missionId) {
        return hql("select e from SimulationRunLog e where e.missionId = :missionId order by e.startedAt desc")
                .setParameter("missionId", missionId)
                .setMaxResults(25)
                .getResultList();
    }
}
