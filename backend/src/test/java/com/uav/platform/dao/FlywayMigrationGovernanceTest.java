package com.uav.platform.dao;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Guards Flyway migration hygiene: unique sequential versions and zero demo/seed/scrub migrations
 * added from V74 onward (V73 neutralizes legacy V59/V63/V64 demo accounts; demo data belongs
 * exclusively in db/seed for local/staging profiles).
 */
class FlywayMigrationGovernanceTest {

    private static final Pattern VERSIONED_FILE = Pattern.compile("^V(\\d+)__([a-z0-9_]+)\\.sql$");
    private static final int DEMO_FREE_CUTOFF_VERSION = 74;
    private static final List<String> FORBIDDEN_DEMO_TOKENS =
            List.of("demo", "seed", "scrub", "fake_data", "sample_data");

    @Test
    void migrationsHaveUniqueVersionsAndNoNewDemoSeedFilesFromV74Onward() throws IOException {
        Path migrationDir = Path.of("src/main/resources/db/migration");
        assertTrue(Files.isDirectory(migrationDir), "Expected Flyway migration directory");

        List<Path> files;
        try (var stream = Files.list(migrationDir)) {
            files =
                    stream.filter(Files::isRegularFile)
                            .filter(p -> p.getFileName().toString().endsWith(".sql"))
                            .sorted()
                            .toList();
        }
        assertFalse(files.isEmpty(), "Expected Flyway migration files");

        Set<Integer> seenVersions = new HashSet<>();
        int maxVersion = 0;
        for (Path file : files) {
            String name = file.getFileName().toString();
            Matcher matcher = VERSIONED_FILE.matcher(name);
            assertTrue(
                    matcher.matches(),
                    "Migration filename must follow V<num>__<snake_case>.sql: " + name);
            int version = Integer.parseInt(matcher.group(1));
            assertTrue(
                    seenVersions.add(version),
                    "Duplicate Flyway migration version V" + version + " in " + name);
            maxVersion = Math.max(maxVersion, version);

            if (version >= DEMO_FREE_CUTOFF_VERSION) {
                String lower = name.toLowerCase(Locale.ROOT);
                for (String token : FORBIDDEN_DEMO_TOKENS) {
                    assertFalse(
                            lower.contains(token),
                            "Demo/seed migration is forbidden in production Flyway from V"
                                    + DEMO_FREE_CUTOFF_VERSION
                                    + "+: "
                                    + name);
                }
            }
        }
        assertTrue(maxVersion >= 72, "Expected schema baseline at least V72");
    }
}
