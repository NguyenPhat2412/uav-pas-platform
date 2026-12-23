package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;

import com.uav.platform.entity.Mission;
import com.uav.platform.entity.ProjectSubscription;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.ProjectSubscriptionStatus;
import com.uav.platform.enums.SubscriptionScheduleType;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

class MissionOperationsSubscriptionTest {
    private static Mission order(SubscriptionScheduleType type) {
        ProjectSubscription sub = new ProjectSubscription();
        sub.setScheduleType(type);
        sub.setNextRunDate(LocalDate.now());
        Mission m = new Mission();
        m.setStatus(MissionStatus.PENDING_CONFIRMATION);
        m.setSubscription(sub);
        return m;
    }

    @Test
    void cancellingTheOnlyOrderEndsAOneOffService() {
        Mission m = order(SubscriptionScheduleType.ONCE);
        MissionOperations.transitionTo(m, MissionStatus.CANCELLED);
        assertEquals(ProjectSubscriptionStatus.ENDED, m.getSubscription().getStatus());
        assertNull(m.getSubscription().getNextRunDate());
    }

    @Test
    void aRecurringServiceKeepsRunningAfterOneCancelledOrder() {
        Mission m = order(SubscriptionScheduleType.WEEKLY);
        MissionOperations.transitionTo(m, MissionStatus.CANCELLED);
        assertEquals(ProjectSubscriptionStatus.ACTIVE, m.getSubscription().getStatus());
    }
}
