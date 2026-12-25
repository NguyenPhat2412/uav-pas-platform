package com.uav.platform.integration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.asyncDispatch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.uav.platform.config.ApiRoutes;
import com.uav.platform.dao.IMediaAssetDao;
import com.uav.platform.dao.IProviderDocumentDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.record.ObjectStream;
import com.uav.platform.dto.request.ProviderDocumentCreateRequest;
import com.uav.platform.dto.request.ProviderDocumentModerationRequest;
import com.uav.platform.dto.request.ProviderModerationRequest;
import com.uav.platform.dto.request.ProviderOnboardingRequest;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.MediaAsset;
import com.uav.platform.entity.ProviderDocument;
import com.uav.platform.enums.MediaType;
import com.uav.platform.enums.ProviderDocumentStatus;
import com.uav.platform.enums.ProviderDocumentType;
import com.uav.platform.enums.ProviderType;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.enums.UserRole;
import com.uav.platform.enums.UserStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.MarketplaceAdminService;
import com.uav.platform.service.MarketplaceProviderService;
import com.uav.platform.service.ObjectStorageService;
import com.uav.platform.support.ProviderKycTestSupport;
import com.uav.platform.support.TestTx;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.util.List;
import java.util.UUID;

@SpringBootTest(
        properties =
                "spring.datasource.url=jdbc:h2:mem:uav_provider_kyc;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE")
class ProviderVerificationWorkflowIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired IUserDao users;
    @Autowired IProviderDocumentDao providerDocuments;
    @Autowired IMediaAssetDao mediaAssets;
    @Autowired MarketplaceProviderService providerService;
    @Autowired MarketplaceAdminService adminService;
    @Autowired IProviderProfileDao providerProfiles;
    @MockitoBean ObjectStorageService storage;

    private final ObjectMapper objectMapper = new ObjectMapper();

    MockMvc mvc;

    @BeforeEach
    void setupMvc() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test
    void providerVerificationRequiredDocumentsAdminDocumentReviewAndResubmissionLifecycle()
            throws Exception {
        AppUser admin = createUser("kyc_admin_" + suffix(), UserRole.ROLE_ADMIN);
        AppUser companyOwner = createUser("kyc_company_" + suffix(), UserRole.ROLE_PILOT);
        AppUser individualOwner = createUser("kyc_indiv_" + suffix(), UserRole.ROLE_PILOT);

        // 1. Company creates DRAFT profile (submitForReview = false)
        var companyProfile =
                providerService.upsertMyProfile(
                        new ProviderOnboardingRequest(
                                "VietSky Enterprise Survey",
                                ProviderType.COMPANY,
                                "0318889991",
                                "CAAV-CO-2026",
                                "Doanh nghiệp bay khảo sát hạ tầng.",
                                "Hà Nội",
                                150,
                                "0901234567",
                                "Vietcombank",
                                "0011002233445",
                                "CONG TY VIETSKY",
                                false),
                        companyOwner.getUsername());
        assertEquals(ProviderVerificationStatus.DRAFT, companyProfile.verificationStatus());

        // 2. Submitting without required documents fails with REQUIRED_DOCUMENTS_MISSING
        SystemException missingErr =
                assertThrows(
                        SystemException.class,
                        () -> providerService.submitForVerification(companyOwner.getUsername()));
        assertEquals("REQUIRED_DOCUMENTS_MISSING", missingErr.getCode());
        assertTrue(missingErr.getMessage().contains("Giấy phép ĐKKD"));
        assertTrue(missingErr.getMessage().contains("Hồ sơ thuế & đối soát"));

        // 3. Upload confirmed MediaAsset and attach all 7 mandatory COMPANY documents
        MediaAsset media = new MediaAsset();
        media.setOriginalName("cccd-rep.pdf");
        media.setObjectKey("document/" + UUID.randomUUID() + "-cccd-rep.pdf");
        media.setContentType("application/pdf");
        media.setSize(4096L);
        media.setType(MediaType.DOCUMENT);
        media.setUploadedBy(companyOwner.getUsername());
        media.setStorageProvider("minio");
        media.setConfirmed(true);
        media.setLinkedEntityType("PROVIDER_DOCUMENT");
        media.setLinkedEntityId(companyProfile.id().toString());
        MediaAsset savedMedia = TestTx.call(() -> mediaAssets.save(media));

        var idCardDoc =
                providerService.addDocument(
                        new ProviderDocumentCreateRequest(
                                ProviderDocumentType.IDENTITY_CARD,
                                "CCCD người đại diện pháp luật",
                                "001090123456",
                                java.time.LocalDate.now().plusYears(1),
                                null,
                                savedMedia.getId()),
                        companyOwner.getUsername());
        assertNotNull(idCardDoc.createdAt());
        assertNotNull(idCardDoc.updatedAt());
        assertEquals(savedMedia.getId(), idCardDoc.mediaAssetId());

        for (ProviderDocumentType type :
                List.of(
                        ProviderDocumentType.BUSINESS_LICENSE,
                        ProviderDocumentType.PILOT_CERTIFICATE,
                        ProviderDocumentType.UAV_REGISTRATION,
                        ProviderDocumentType.INSURANCE_POLICY,
                        ProviderDocumentType.PLATFORM_FEE_AGREEMENT,
                        ProviderDocumentType.TAX_SETTLEMENT_DOSSIER)) {
            providerService.addDocument(
                    new ProviderDocumentCreateRequest(
                            type,
                            "Hồ sơ " + type.name(),
                            "NUM-" + type.name(),
                            java.time.LocalDate.now().plusYears(1),
                            null,
                            ProviderKycTestSupport.uploadedDocumentMedia(
                                    providerService,
                                    companyProfile.id(),
                                    companyOwner.getUsername(),
                                    type.name().toLowerCase() + ".pdf")),
                    companyOwner.getUsername());
        }

        // New documents must carry an uploaded file: an external link alone is rejected.
        SystemException linkOnly =
                assertThrows(
                        SystemException.class,
                        () ->
                                providerService.addDocument(
                                        new ProviderDocumentCreateRequest(
                                                ProviderDocumentType.FLIGHT_OPERATION_PERMIT,
                                                "Phép bay",
                                                null,
                                                java.time.LocalDate.now().plusYears(1),
                                                "https://docs.example.com/fp.pdf",
                                                null),
                                        companyOwner.getUsername()));
        assertEquals("DOCUMENT_FILE_REQUIRED", linkOnly.getCode());
        assertEquals(400, linkOnly.getStatus().value());

        // 4. Submit verification via REST endpoint -> transitions DRAFT -> PENDING_REVIEW
        mvc.perform(
                        post(ApiRoutes.Marketplace.PROVIDER_BASE
                                        + ApiRoutes.Marketplace.SUBMIT_VERIFICATION)
                                .with(authentication(authOf(companyOwner)))
                                .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus").value("PENDING_REVIEW"))
                .andExpect(jsonPath("$.documents.length()").value(7));

        // 5. Pure Hibernate DAO findByIdAndProviderId enforces provider isolation
        assertTrue(
                providerDocuments
                        .findByIdAndProviderId(idCardDoc.id(), companyProfile.id())
                        .isPresent());
        assertFalse(providerDocuments.findByIdAndProviderId(idCardDoc.id(), -1L).isPresent());

        // 6. Admin inspects all provider documents via GET
        // /api/v1/admin/marketplace/providers/{providerId}/documents
        mvc.perform(
                        get(
                                        ApiRoutes.Marketplace.ADMIN_BASE
                                                + ApiRoutes.Marketplace.ADMIN_PROVIDER_DOCUMENTS,
                                        companyProfile.id())
                                .with(authentication(authOf(admin))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(7))
                .andExpect(jsonPath("$[0].updatedAt").isNotEmpty());

        // Non-admin cannot access admin document endpoints
        mvc.perform(
                        get(
                                        ApiRoutes.Marketplace.ADMIN_BASE
                                                + ApiRoutes.Marketplace.ADMIN_PROVIDER_DOCUMENTS,
                                        companyProfile.id())
                                .with(authentication(authOf(companyOwner))))
                .andExpect(status().isForbidden());

        // 6b. Admin previews the stored file inline; non-admins and foreign providers cannot.
        byte[] pdf = "%PDF-1.7 kyc".getBytes(java.nio.charset.StandardCharsets.UTF_8);
        when(storage.openStream(eq(savedMedia.getObjectKey()), isNull()))
                .thenReturn(
                        new ObjectStream(
                                new java.io.ByteArrayInputStream(pdf),
                                "application/pdf",
                                pdf.length,
                                null,
                                null,
                                null));
        String fileRoute =
                ApiRoutes.Marketplace.ADMIN_BASE
                        + ApiRoutes.Marketplace.ADMIN_PROVIDER_DOCUMENT_FILE;
        MvcResult started =
                mvc.perform(
                                get(fileRoute, companyProfile.id(), idCardDoc.id())
                                        .with(authentication(authOf(admin))))
                        .andExpect(request().asyncStarted())
                        .andReturn();
        mvc.perform(asyncDispatch(started))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "application/pdf"))
                .andExpect(
                        header().string(
                                        "Content-Disposition",
                                        org.hamcrest.Matchers.allOf(
                                                org.hamcrest.Matchers.startsWith("inline;"),
                                                org.hamcrest.Matchers.containsString(
                                                        "filename*=UTF-8''cccd-rep.pdf"))))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Cache-Control", "private, no-store"))
                .andExpect(header().longValue("Content-Length", pdf.length))
                .andExpect(content().bytes(pdf));
        mvc.perform(
                        get(fileRoute, companyProfile.id(), idCardDoc.id())
                                .with(authentication(authOf(companyOwner))))
                .andExpect(status().isForbidden());
        mvc.perform(
                        get(fileRoute, companyProfile.id() + 100_000, idCardDoc.id())
                                .with(authentication(authOf(admin))))
                .andExpect(status().isNotFound());
        mvc.perform(
                        get(ApiRoutes.Marketplace.ADMIN_BASE
                                        + ApiRoutes.Marketplace.ADMIN_PROVIDERS)
                                .param("keyword", "VietSky")
                                .with(authentication(authOf(admin))))
                .andExpect(status().isOk())
                .andExpect(
                        jsonPath(
                                        "$.content[0].documents[?(@.id == %s)].contentType",
                                        idCardDoc.id())
                                .value("application/pdf"))
                .andExpect(
                        jsonPath(
                                        "$.content[0].documents[?(@.id == %s)].originalFileName",
                                        idCardDoc.id())
                                .value("cccd-rep.pdf"));

        // 7. Admin rejects single document via PATCH without note -> 400
        mvc.perform(
                        patch(
                                        ApiRoutes.Marketplace.ADMIN_BASE
                                                + ApiRoutes.Marketplace
                                                        .ADMIN_PROVIDER_DOCUMENT_BY_ID,
                                        companyProfile.id(),
                                        idCardDoc.id())
                                .with(authentication(authOf(admin)))
                                .with(csrf())
                                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                new ProviderDocumentModerationRequest(
                                                        ProviderDocumentStatus.REJECTED,
                                                        "",
                                                        null))))
                .andExpect(status().isBadRequest());

        // 8. Admin rejects single document with clear reviewerNote -> 200
        mvc.perform(
                        patch(
                                        ApiRoutes.Marketplace.ADMIN_BASE
                                                + ApiRoutes.Marketplace
                                                        .ADMIN_PROVIDER_DOCUMENT_BY_ID,
                                        companyProfile.id(),
                                        idCardDoc.id())
                                .with(authentication(authOf(admin)))
                                .with(csrf())
                                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                new ProviderDocumentModerationRequest(
                                                        ProviderDocumentStatus.REJECTED,
                                                        "Ảnh CCCD bị mờ góc phải",
                                                        null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"))
                .andExpect(jsonPath("$.reviewerNote").value("Ảnh CCCD bị mờ góc phải"));

        // 9. Admin rejects provider profile -> provider cannot resubmit until replacing rejected
        // IDENTITY_CARD
        adminService.moderateProvider(
                companyProfile.id(),
                new ProviderModerationRequest(
                        ProviderVerificationStatus.REJECTED, "Cần bổ sung ảnh CCCD rõ nét", null),
                admin.getUsername());

        SystemException stillMissing =
                assertThrows(
                        SystemException.class,
                        () -> providerService.submitForVerification(companyOwner.getUsername()));
        assertEquals("REQUIRED_DOCUMENTS_MISSING", stillMissing.getCode());
        assertTrue(stillMissing.getMessage().contains("CCCD/Hộ chiếu"));

        // 10. Provider deletes rejected doc, uploads clear replacement, and resubmits
        providerService.deleteDocument(idCardDoc.id(), companyOwner.getUsername());
        var replacement =
                providerService.addDocument(
                        new ProviderDocumentCreateRequest(
                                ProviderDocumentType.IDENTITY_CARD,
                                "CCCD rõ nét bản mới",
                                "001090123456",
                                java.time.LocalDate.now().plusYears(1),
                                null,
                                ProviderKycTestSupport.uploadedDocumentMedia(
                                        providerService,
                                        companyProfile.id(),
                                        companyOwner.getUsername(),
                                        "cccd-v2.pdf")),
                        companyOwner.getUsername());
        assertEquals(ProviderDocumentStatus.PENDING, replacement.status());

        // Resubmit transitions REJECTED -> PENDING_REVIEW
        var resubmitted = providerService.submitForVerification(companyOwner.getUsername());
        assertEquals(ProviderVerificationStatus.PENDING_REVIEW, resubmitted.verificationStatus());

        // 11. Admin approves replacement doc individually -> cannot be deleted once APPROVED
        mvc.perform(
                        patch(
                                        ApiRoutes.Marketplace.ADMIN_BASE
                                                + ApiRoutes.Marketplace
                                                        .ADMIN_PROVIDER_DOCUMENT_BY_ID,
                                        companyProfile.id(),
                                        replacement.id())
                                .with(authentication(authOf(admin)))
                                .with(csrf())
                                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                new ProviderDocumentModerationRequest(
                                                        ProviderDocumentStatus.APPROVED,
                                                        "Đã đối chiếu bản gốc",
                                                        null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        SystemException lockedErr =
                assertThrows(
                        SystemException.class,
                        () ->
                                providerService.deleteDocument(
                                        replacement.id(), companyOwner.getUsername()));
        assertEquals("DOCUMENT_LOCKED", lockedErr.getCode());

        // 12. VERIFIED requires every required document to be individually APPROVED
        SystemException notApproved =
                assertThrows(
                        SystemException.class,
                        () ->
                                adminService.moderateProvider(
                                        companyProfile.id(),
                                        new ProviderModerationRequest(
                                                ProviderVerificationStatus.VERIFIED, null, null),
                                        admin.getUsername()));
        assertEquals("REQUIRED_DOCUMENTS_NOT_APPROVED", notApproved.getCode());
        for (var doc : adminService.listProviderDocuments(companyProfile.id())) {
            if (doc.status() == ProviderDocumentStatus.PENDING) {
                adminService.moderateProviderDocument(
                        companyProfile.id(),
                        doc.id(),
                        new ProviderDocumentModerationRequest(
                                ProviderDocumentStatus.APPROVED, null, null),
                        admin.getUsername());
            }
        }

        // Admin verifies profile -> subsequent submitForVerification returns
        // PROVIDER_ALREADY_VERIFIED
        adminService.moderateProvider(
                companyProfile.id(),
                new ProviderModerationRequest(
                        ProviderVerificationStatus.VERIFIED, "Đạt chuẩn KYC", null),
                admin.getUsername());
        SystemException alreadyVerified =
                assertThrows(
                        SystemException.class,
                        () -> providerService.submitForVerification(companyOwner.getUsername()));
        assertEquals("PROVIDER_ALREADY_VERIFIED", alreadyVerified.getCode());

        // 13. Admin suspends profile -> addDocument / deleteDocument / submitForVerification
        // blocked
        adminService.moderateProvider(
                companyProfile.id(),
                new ProviderModerationRequest(
                        ProviderVerificationStatus.SUSPENDED, "Tạm khoá kiểm tra", null),
                admin.getUsername());
        SystemException suspendedErr =
                assertThrows(
                        SystemException.class,
                        () ->
                                providerService.addDocument(
                                        new ProviderDocumentCreateRequest(
                                                ProviderDocumentType.FLIGHT_OPERATION_PERMIT,
                                                "Phép bay",
                                                "FP-01",
                                                java.time.LocalDate.now().plusYears(1),
                                                "https://docs.example.com/fp.pdf",
                                                null),
                                        companyOwner.getUsername()));
        assertEquals("PROVIDER_SUSPENDED", suspendedErr.getCode());

        // 14. Individual provider only requires 5 mandatory docs (no BUSINESS_LICENSE /
        // TAX_SETTLEMENT_DOSSIER)
        var individualProfile =
                providerService.upsertMyProfile(
                        new ProviderOnboardingRequest(
                                "Phi công Độc lập A",
                                ProviderType.INDIVIDUAL,
                                "079091000111",
                                "CAAV-IND-01",
                                "Phi công cá nhân",
                                "Đà Nẵng",
                                80,
                                "0912333444",
                                "ACB",
                                "99887766",
                                "NGUYEN VAN A",
                                false),
                        individualOwner.getUsername());
        for (ProviderDocumentType type :
                List.of(
                        ProviderDocumentType.IDENTITY_CARD,
                        ProviderDocumentType.PILOT_CERTIFICATE,
                        ProviderDocumentType.UAV_REGISTRATION,
                        ProviderDocumentType.INSURANCE_POLICY,
                        ProviderDocumentType.PLATFORM_FEE_AGREEMENT)) {
            providerService.addDocument(
                    new ProviderDocumentCreateRequest(
                            type,
                            "Hồ sơ cá nhân " + type.name(),
                            "IND-" + type.name(),
                            java.time.LocalDate.now().plusYears(1),
                            null,
                            ProviderKycTestSupport.uploadedDocumentMedia(
                                    providerService,
                                    individualProfile.id(),
                                    individualOwner.getUsername(),
                                    type.name().toLowerCase() + ".pdf")),
                    individualOwner.getUsername());
        }
        var indivSubmitted = providerService.submitForVerification(individualOwner.getUsername());
        assertEquals(
                ProviderVerificationStatus.PENDING_REVIEW, indivSubmitted.verificationStatus());

        // 15. Legacy link-only documents stay readable but have no stored file to preview.
        ProviderDocument legacy = new ProviderDocument();
        legacy.setProvider(
                TestTx.call(() -> providerProfiles.findById(individualProfile.id()).orElseThrow()));
        legacy.setDocumentType(ProviderDocumentType.FLIGHT_OPERATION_PERMIT);
        legacy.setTitle("Phép bay (liên kết cũ)");
        legacy.setFileUrl("https://docs.example.com/legacy.pdf");
        ProviderDocument savedLegacy = TestTx.call(() -> providerDocuments.save(legacy));
        mvc.perform(
                        get(fileRoute, individualProfile.id(), savedLegacy.getId())
                                .with(authentication(authOf(admin))))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("DOCUMENT_FILE_NOT_STORED"));
        // Another provider's document id under this provider path is not found.
        mvc.perform(
                        get(fileRoute, individualProfile.id(), idCardDoc.id())
                                .with(authentication(authOf(admin))))
                .andExpect(status().isNotFound());
    }

    /** What goes wrong with partner papers: out of date, half uploaded, or a suspended account. */
    @Test
    void expiredHalfUploadedAndSuspendedPartnerPapersAreRefused() {
        AppUser admin = createUser("kyc_adm2_" + suffix(), UserRole.ROLE_ADMIN);
        AppUser owner = createUser("kyc_own2_" + suffix(), UserRole.ROLE_PILOT);
        String name = owner.getUsername();
        var profile =
                providerService.upsertMyProfile(
                        new ProviderOnboardingRequest(
                                "Đội bay giấy tờ lỗi",
                                ProviderType.INDIVIDUAL,
                                "079091000222",
                                "CAAV-IND-02",
                                "Cá nhân",
                                "Huế",
                                80,
                                "0912333555",
                                "ACB",
                                "99887767",
                                "NGUYEN VAN B",
                                false),
                        name);

        Long halfUploaded =
                ProviderKycTestSupport.uploadedDocumentMedia(
                        providerService, profile.id(), name, "half.pdf");
        MediaAsset pending = mediaAssets.findById(halfUploaded).orElseThrow();
        pending.setConfirmed(false);
        TestTx.call(() -> mediaAssets.save(pending));
        assertEquals(
                "MEDIA_NOT_CONFIRMED",
                refusal(() -> providerService.addDocument(insurance(1, halfUploaded), name)));
        assertEquals(
                "DOCUMENT_EXPIRY_REQUIRED",
                refusal(() -> providerService.addDocument(insurance(null, halfUploaded), name)));

        var doc =
                providerService.addDocument(
                        insurance(
                                1,
                                ProviderKycTestSupport.uploadedDocumentMedia(
                                        providerService, profile.id(), name, "ok.pdf")),
                        name);
        // The date on the scan is already past, so the reviewer cannot approve it by mistake.
        assertEquals(
                "DOCUMENT_EXPIRED",
                refusal(
                        () ->
                                adminService.moderateProviderDocument(
                                        profile.id(),
                                        doc.id(),
                                        new ProviderDocumentModerationRequest(
                                                ProviderDocumentStatus.APPROVED,
                                                null,
                                                java.time.LocalDate.now().minusDays(1)),
                                        admin.getUsername())));
        var stored = providerDocuments.findById(doc.id()).orElseThrow();
        assertEquals(ProviderDocumentStatus.PENDING, stored.getStatus());
        assertEquals(java.time.LocalDate.now().plusYears(1), stored.getExpiresOn());

        // Only a verified partner can be suspended through the API; the rule is the same either
        // way.
        var suspended = providerProfiles.findById(profile.id()).orElseThrow();
        suspended.setVerificationStatus(ProviderVerificationStatus.SUSPENDED);
        TestTx.call(() -> providerProfiles.save(suspended));
        assertEquals(
                "PROVIDER_SUSPENDED", refusal(() -> providerService.submitForVerification(name)));
        assertEquals(
                "PROVIDER_SUSPENDED",
                refusal(() -> providerService.deleteDocument(doc.id(), name)));
    }

    private static ProviderDocumentCreateRequest insurance(Integer years, Long mediaId) {
        return new ProviderDocumentCreateRequest(
                ProviderDocumentType.INSURANCE_POLICY,
                "Bảo hiểm",
                null,
                years == null ? null : java.time.LocalDate.now().plusYears(years),
                null,
                mediaId);
    }

    private static String refusal(org.junit.jupiter.api.function.Executable call) {
        return assertThrows(SystemException.class, call).getCode();
    }

    private AppUser createUser(String username, UserRole role) {
        AppUser u = new AppUser();
        u.setUsername(username);
        u.setEmail(username + "@example.com");
        u.setFullName(username);
        u.setPasswordHash("bcrypt-placeholder");
        u.setRole(role);
        u.setStatus(UserStatus.ACTIVE);
        u.setEmailVerified(true);
        return TestTx.call(() -> users.save(u));
    }

    private UsernamePasswordAuthenticationToken authOf(AppUser user) {
        return UsernamePasswordAuthenticationToken.authenticated(
                user.getUsername(),
                "n/a",
                List.of(new SimpleGrantedAuthority(user.getRole().name())));
    }

    private static String suffix() {
        return UUID.randomUUID().toString().substring(0, 6);
    }
}
