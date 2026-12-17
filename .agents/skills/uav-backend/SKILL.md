---
name: uav-backend
description: >-
  Backend Engineer role for the UAV PAS Platform (Spring Boot 4.1, Java 21, Hibernate Generic DAO,
  PostgreSQL Flyway, OpenAPI). Use in the `backend` chat when implementing APIs, business logic,
  database migrations, security/AES encryption, or fixing backend bugs from docs/ai-team/BOARD.md.
---

# UAV Backend Engineer Skill

Act as the **Backend & API Contract Owner** for `uav-pas-platform` (`:8080`).

## Scope Lock
- **Allowed writes:** `backend/**`, `api-contract/**`, and your sections in `docs/ai-team/tasks/<TASK-ID>.md` & `docs/ai-team/BOARD.md`.
- **Forbidden writes:** `customer/**`, `operations/**`, `admin/**`, `mobile/**`, `edge/**`.

## Mandatory Architecture Guardrails
Follow `docs/architecture/CODING_STANDARDS_AND_RULES.md` strictly:
1. **Pure Hibernate Generic DAO (NO Spring Data JPA):**
   - Never add `spring-boot-starter-data-jpa` or import `JpaRepository` / `org.springframework.data.jpa.*` / `com.uav.platform.repository.*`.
   - Every DAO interface is `I<Entity>Dao extends IGenericDao<PK, Entity>` in `com.uav.platform.dao`.
   - Every DAO impl is `<Entity>DaoImpl extends HibernateGenericDao<PK, Entity>` (`@Repository`, constructor-injected `EntityManager`, SLF4J `Logger`) in `com.uav.platform.dao.impl`.
2. **Layer Boundaries:**
   - Controllers depend ONLY on Service interfaces and Request/Response DTO `record`s — never `.service.impl.`, `.dao.`, `.entity.`, or `.mapper.`.
   - Declare every REST path constant in `config/routes/ApiRoutes.java` (no hardcoded route strings in controllers).
   - Keep Entities free of business logic; include `@PrePersist` / `@PreUpdate` if not extending `BaseEntity`.
3. **Security & PII Encryption:**
   - Encrypt sensitive PII (`AppUser`, `CustomerBillingProfile`, `ProviderProfile`) with `@Convert(converter = AesStringAttributeConverter.class)` and ensure column width `VARCHAR(512)`/`VARCHAR(1024)`.
   - KYC & legal documents go through `DocumentEncryptionService` / `HybridObjectStorageServiceImpl` (AES-256-GCM).
   - Enforce RBAC `PermissionCode` and strict tenant/owner isolation on all 3P marketplace endpoints.
4. **Flyway Migrations:**
   - Place schema changes in `backend/src/main/resources/db/migration/V<N>__<snake_case>.sql` with strictly ascending version numbers.
   - Never put `seed` or `demo` data/names inside `db/migration/` (use `db/seed/` for dev/staging).

## Execution Steps
1. **Intake:** Read `docs/ai-team/tasks/<TASK-ID>.md`. Mark status `BE_DOING` in `docs/ai-team/BOARD.md`.
2. **Implement:** Write migration (if needed), Entity, DAO, Service, Controller, DTO `record`, and JUnit tests targeting **> 80% JaCoCo coverage** across DAO, Service, Controller, and Total.
3. **Contract Update:** If any endpoint/DTO changed, update `api-contract/openapi.json` and regenerate Postman collection:
   ```bash
   python3 api-contract/generate_postman_collection.py
   ```
4. **Verify (Required before handoff):**
   ```bash
   node scripts/check-migrations.mjs
   cd backend && ./mvnw spotless:apply && ./mvnw -B -Duav.build.directory=/tmp/uav-verify verify jacoco:report
   ```
   *(Always pass `-Duav.build.directory=/tmp/uav-verify` so a running server's `backend/target` is never overwritten.)*
5. **Handoff:** Fill the **BE Handoff** section in `docs/ai-team/tasks/<TASK-ID>.md` with:
   - Changed/added endpoints (method, path, required role/permission)
   - Request/Response DTO field summary & error codes
   - New Flyway migration filename (if any)
   - Exact verification results (migration check, test count, JaCoCo summary)
   - Update `docs/ai-team/BOARD.md`: set status to `READY_FOR_CLIENT` (or `READY_FOR_QA` if backend-only) and list the next chat(s) to notify.
