package com.uav.platform.dao;

import static org.junit.jupiter.api.Assertions.*;

import com.uav.platform.entity.AppUser;
import com.uav.platform.enums.UserRole;
import com.uav.platform.enums.UserStatus;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

@SpringBootTest
@Transactional
class SeedDemoAccountsNeutralizedMigrationTest {

    private static final String SHARED_LEGACY_HASH =
            "$2a$10$7EqJtq98hPqEX7fNZaFWoOhi5L3s2W0p8tG5Q7r0nQ4Y6s8m9K1a2";

    @Autowired private IUserDao userDao;
    @Autowired private JdbcTemplate jdbcTemplate;
    @Autowired private EntityManager entityManager;

    @Test
    void v73NeutralizesAllSeededDemoAccountsToDemoInvalidWithoutTouchingRealUsers()
            throws IOException {
        Map<String, String> seededUsers =
                Map.of(
                        "skysurvey_vn", "contact@skysurvey.vn",
                        "aerogrid_inspect", "ops@aerogrid.vn",
                        "mekong_agrodrone", "dispatch@mekongdrone.vn",
                        "demo_fleet", "demo.fleet@uav.local",
                        "demo_fleet_north", "demo.fleet.north@uav.local",
                        "demo_customer", "demo.customer@uav.local",
                        "demo_pilot", "demo.pilot@uav.local");

        int phoneIdx = 1;
        for (var entry : seededUsers.entrySet()) {
            AppUser u =
                    new AppUser(
                            entry.getKey(),
                            entry.getValue(),
                            SHARED_LEGACY_HASH,
                            "090000010" + (phoneIdx++),
                            "Seed " + entry.getKey(),
                            null,
                            UserRole.ROLE_PILOT,
                            UserStatus.ACTIVE);
            u.setEmailVerified(true);
            userDao.saveAndFlush(u);
        }

        // Real account that must never be touched by V73.
        String realHash = "$2a$10$realUserHashValueKeepUntouched000000000000000000000000";
        AppUser realUser =
                new AppUser(
                        "real_operator",
                        "real.operator@company.vn",
                        realHash,
                        "0900000999",
                        "Real User",
                        null,
                        UserRole.ROLE_OPERATOR,
                        UserStatus.ACTIVE);
        realUser.setEmailVerified(true);
        userDao.saveAndFlush(realUser);
        entityManager.clear();

        String v73Sql =
                Files.readString(
                        Path.of(
                                "src/main/resources/db/migration/V73__neutralize_seed_demo_accounts.sql"));
        jdbcTemplate.execute(v73Sql);

        List<Map<String, Object>> seedRows =
                jdbcTemplate.queryForList(
                        """
                        SELECT username, email, password_hash
                        FROM users
                        WHERE username IN ('skysurvey_vn', 'aerogrid_inspect', 'mekong_agrodrone', 'demo_fleet', 'demo_fleet_north', 'demo_customer', 'demo_pilot')
                        """);
        assertEquals(7, seedRows.size());
        for (Map<String, Object> row : seedRows) {
            String username = (String) row.get("username");
            String email = (String) row.get("email");
            String hash = (String) row.get("password_hash");
            assertEquals(username + "@demo.invalid", email, "Seed user must use @demo.invalid");
            assertNotEquals(SHARED_LEGACY_HASH, hash, "Shared legacy bcrypt hash must be replaced");
            assertTrue(hash.startsWith("$2a$10$"), "Replacement hash must be valid bcrypt");
        }

        Map<String, Object> realRow =
                jdbcTemplate.queryForMap(
                        "SELECT email, password_hash FROM users WHERE username = 'real_operator'");
        assertEquals("real.operator@company.vn", realRow.get("email"));
        assertEquals(realHash, realRow.get("password_hash"));

        Integer legacyHashRemaining =
                jdbcTemplate.queryForObject(
                        "SELECT COUNT(*) FROM users WHERE password_hash = ?",
                        Integer.class,
                        SHARED_LEGACY_HASH);
        assertEquals(0, legacyHashRemaining, "No user may retain the shared legacy demo hash");
    }

    @Test
    void v73DoesNotModifyRealUserSharingSeedUsernameWithDifferentEmail() throws IOException {
        String realHash = "$2a$10$realUserSameUsernameKeepUntouched000000000000000000000";
        AppUser sameUsernameRealUser =
                new AppUser(
                        "demo_fleet",
                        "real.fleet@company.vn",
                        realHash,
                        "0900000888",
                        "Real Fleet Owner",
                        null,
                        UserRole.ROLE_PILOT,
                        UserStatus.ACTIVE);
        sameUsernameRealUser.setEmailVerified(true);
        userDao.saveAndFlush(sameUsernameRealUser);
        entityManager.clear();

        String v73Sql =
                Files.readString(
                        Path.of(
                                "src/main/resources/db/migration/V73__neutralize_seed_demo_accounts.sql"));
        jdbcTemplate.execute(v73Sql);

        Map<String, Object> row =
                jdbcTemplate.queryForMap(
                        "SELECT email, password_hash FROM users WHERE username = 'demo_fleet'");
        assertEquals("real.fleet@company.vn", row.get("email"));
        assertEquals(realHash, row.get("password_hash"));
    }
}
