package com.uav.platform.dao.base;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;

import com.uav.platform.entity.WebhookDeliveryLog;
import com.uav.platform.error.SystemException;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;

/** appendPageableSort splices the sort property into HQL; only field paths may get through. */
class PageableSortInjectionTest {

    private static final String BASE = "select e from WebhookDeliveryLog e";

    private final HibernateGenericDao<Long, WebhookDeliveryLog> dao =
            new HibernateGenericDao<>(WebhookDeliveryLog.class, mock(EntityManager.class)) {};

    @Test
    void fieldAndNestedFieldPathsAreAppended() {
        String hql =
                dao.appendPageableSort(
                        BASE,
                        PageRequest.of(
                                0,
                                10,
                                Sort.by(
                                        Sort.Order.desc("attemptedAt"),
                                        Sort.Order.asc("subscription.id"))));

        assertEquals(BASE + " order by e.attemptedAt desc, subscription.id asc", hql);
    }

    @Test
    void sortPropertyCarryingHqlIsRejected() {
        PageRequest injected =
                PageRequest.of(
                        0, 10, Sort.by("attemptedAt, (select max(u.passwordHash) from AppUser u)"));

        SystemException ex =
                assertThrows(SystemException.class, () -> dao.appendPageableSort(BASE, injected));
        assertEquals("INVALID_SORT_PROPERTY", ex.getCode());
    }
}
