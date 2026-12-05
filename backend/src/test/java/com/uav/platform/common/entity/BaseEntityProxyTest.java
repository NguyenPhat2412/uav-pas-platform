package com.uav.platform.common.entity;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotSame;

import com.uav.platform.dao.IUserDao;
import com.uav.platform.entity.AppUser;
import com.uav.platform.enums.UserStatus;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

/** A lazy proxy and the loaded entity for the same row are the same entity. */
@SpringBootTest
@Transactional
class BaseEntityProxyTest {

    @Autowired private IUserDao users;
    @Autowired private EntityManager em;

    @Test
    void lazyProxyEqualsTheLoadedEntityWithTheSameId() {
        AppUser saved =
                users.saveAndFlush(
                        new AppUser(
                                "proxy_eq",
                                "proxy_eq@example.com",
                                "h",
                                "0912000111",
                                UserStatus.ACTIVE));
        em.clear();

        AppUser proxy = em.getReference(AppUser.class, saved.getId());
        em.clear();
        AppUser loaded = em.find(AppUser.class, saved.getId());

        assertNotSame(proxy.getClass(), loaded.getClass());
        // Old equals compared getClass(), so the proxy subclass never matched the real entity.
        // Only loaded.equals(proxy) is asserted: calling a method on the detached proxy itself
        // would make Hibernate try to load it.
        assertEquals(loaded, proxy);
    }
}
