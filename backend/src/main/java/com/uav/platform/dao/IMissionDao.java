package com.uav.platform.dao;

import com.uav.platform.dao.base.IGenericDao;
import com.uav.platform.dto.record.IdCountRow;
import com.uav.platform.entity.Mission;
import com.uav.platform.enums.*;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface IMissionDao extends IGenericDao<Long, Mission> {
    Optional<Mission> findByCode(String code);

    long nextCodeValue();

    Optional<Mission> findByIdForUpdate(Long id);

    java.util.List<Mission> findByCustomerIdAndStatusNotIn(
            Long customerId, Collection<MissionStatus> closedStatuses);

    long countActiveByUserId(Long userId, Collection<MissionStatus> closedStatuses);

    long countAnyByUserId(Long userId);

    Optional<Mission> findFirstByUavIdAndStatusOrderByIdDesc(Long uavId, MissionStatus status);

    boolean existsByUavIdAndStatusNotIn(Long uavId, Collection<MissionStatus> terminalStatuses);

    boolean existsByUavIdAndIdNotAndStatusNotIn(
            Long uavId, Long missionId, Collection<MissionStatus> terminalStatuses);

    boolean existsByUavIdAndIdNotAndStatus(Long uavId, Long missionId, MissionStatus status);

    boolean existsByOperatorIdAndIdNotAndStatus(
            Long operatorId, Long missionId, MissionStatus status);

    /** Marketplace missions COMPLETED before the cutoff that still have HELD escrow. */
    List<Long> findIdsWithHeldEscrowCompletedBefore(LocalDateTime completedBefore);

    /** Marketplace orders still waiting for a provider whose start time passed before cutoff. */
    List<Long> findIdsOfUnacceptedMarketplaceOrdersStartedBefore(LocalDateTime startBefore);

    /** Submitted, not yet flown missions whose flight permit was never filed or was rejected. */
    List<Mission> findAwaitingPermitStartingBetween(LocalDateTime from, LocalDateTime until);

    List<Mission> findActiveWithResourcesNotIn(Collection<MissionStatus> excludedStatuses);

    List<IdCountRow> countCompletedByOperator();

    List<Mission> findAllNonDraftWithAssociations();

    List<Mission> findByProviderIdOrderByCreatedAtDesc(Long providerId);

    List<Mission> findOpenRfqMissions(Collection<MissionStatus> openStatuses);

    long countByProjectId(Long projectId);

    boolean existsByProjectIdAndStatusNotIn(
            Long projectId, Collection<MissionStatus> terminalStatuses);

    Optional<Mission> findFirstBySubscriptionIdOrderByIdAsc(Long subscriptionId);

    Optional<Mission> findFirstBySubscriptionIdOrderByIdDesc(Long subscriptionId);
}
