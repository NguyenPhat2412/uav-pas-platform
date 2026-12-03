# Local & Staging Seed Data (`classpath:db/seed`)

This directory holds **non-production** Flyway seed scripts loaded **only** by the `dev` and
`staging` Spring profiles (`spring.flyway.locations=classpath:db/migration,classpath:db/seed`).

## Rules
1. **Never** add demo or seed SQL files to `db/migration/`. Production loads `classpath:db/migration`
   exclusively (`application.properties`), and `scripts/check-migrations.mjs` rejects any new
   migration containing `seed` or `demo` in its filename.
2. **Never** enable the `dev` or `staging` profiles on production servers.
3. All seeded demo accounts in this directory must use non-routable RFC 2606 `@demo.invalid`
   addresses and must never reuse real domains or production credentials.
