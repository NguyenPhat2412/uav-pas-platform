package com.uav.platform.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.uav.platform.dao.IMediaAssetDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.ISarMissionDao;
import com.uav.platform.dao.IStorageDriveNodeDao;
import com.uav.platform.dao.IStorageDriveObjectDao;
import com.uav.platform.dao.ISystemConfigurationDao;
import com.uav.platform.dao.base.HibernateSpecification;
import com.uav.platform.dto.record.DriveAboutInfo;
import com.uav.platform.dto.record.DriveUploadedFile;
import com.uav.platform.dto.record.ObjectMetadata;
import com.uav.platform.dto.record.ObjectStream;
import com.uav.platform.dto.request.GoogleOAuthConfigRequest;
import com.uav.platform.dto.request.RescueDispatchRequest;
import com.uav.platform.dto.request.SarFlightPlanRequest;
import com.uav.platform.dto.request.SarMissionRequest;
import com.uav.platform.dto.request.StorageDriveNodeCreateRequest;
import com.uav.platform.dto.request.StorageDriveNodeUpdateRequest;
import com.uav.platform.dto.request.StorageR2MigrationRequest;
import com.uav.platform.dto.request.TelemetryEvaluateRequest;
import com.uav.platform.dto.response.RescueDispatchResponse;
import com.uav.platform.dto.response.SarCockpitMissionResponse;
import com.uav.platform.dto.response.SarFlightPlanResponse;
import com.uav.platform.dto.response.SarMissionResponse;
import com.uav.platform.dto.response.StorageDriveNodeResponse;
import com.uav.platform.dto.response.StorageR2MigrationResponse;
import com.uav.platform.dto.response.TelemetryEvaluateResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.MediaAsset;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.SarMission;
import com.uav.platform.entity.Station;
import com.uav.platform.entity.StorageDriveNode;
import com.uav.platform.entity.SystemConfiguration;
import com.uav.platform.entity.Uav;
import com.uav.platform.enums.DriveAuthType;
import com.uav.platform.enums.DriveNodeHealth;
import com.uav.platform.enums.MissionPriority;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.SarStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.NotificationService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.WebhookService;

import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpHeaders;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.sql.ResultSet;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Optional;

class SonarBranch2SarStorageTest {

    // ==================== GoogleDriveClientOperations ====================

    private static <T> HttpResponse<T> fakeResp(
            int status, T body, Map<String, List<String>> hdrs) {
        HttpHeaders headers = HttpHeaders.of(hdrs == null ? Map.of() : hdrs, (a, b) -> true);
        return new HttpResponse<>() {
            @Override
            public int statusCode() {
                return status;
            }

            @Override
            public HttpRequest request() {
                return null;
            }

            @Override
            public Optional<HttpResponse<T>> previousResponse() {
                return Optional.empty();
            }

            @Override
            public HttpHeaders headers() {
                return headers;
            }

            @Override
            public T body() {
                return body;
            }

            @Override
            public Optional<javax.net.ssl.SSLSession> sslSession() {
                return Optional.empty();
            }

            @Override
            public URI uri() {
                return null;
            }

            @Override
            public HttpClient.Version version() {
                return HttpClient.Version.HTTP_1_1;
            }
        };
    }

    private HttpResponse<String> strResp(int status, String body, Map<String, List<String>> hdrs) {
        return fakeResp(status, body, hdrs);
    }

    private HttpResponse<InputStream> streamResp(
            int status, InputStream body, Map<String, List<String>> hdrs) {
        return fakeResp(status, body, hdrs);
    }

    @Test
    void googleDriveClient_staticHelpersAndKeyValidation() {
        assertThatThrownBy(() -> new GoogleDriveClientOperations("  ", mock(HttpClient.class)))
                .isInstanceOf(IllegalStateException.class);

        assertThat(GoogleDriveClientOperations.resolveModuleFolder(null)).isEqualTo("general");
        assertThat(GoogleDriveClientOperations.resolveModuleFolder("no-slash"))
                .isEqualTo("general");
        assertThat(GoogleDriveClientOperations.resolveModuleFolder("training/a.pdf"))
                .isEqualTo("training");
        assertThat(GoogleDriveClientOperations.resolveModuleFolder("image/a.png"))
                .isEqualTo("images");
        assertThat(GoogleDriveClientOperations.resolveModuleFolder("video/a.mp4"))
                .isEqualTo("videos");
        assertThat(GoogleDriveClientOperations.resolveModuleFolder("document/a.pdf"))
                .isEqualTo("documents");
        assertThat(GoogleDriveClientOperations.resolveModuleFolder("mission/a.jpg"))
                .isEqualTo("missions");
        assertThat(GoogleDriveClientOperations.resolveModuleFolder("custom!@#/a.bin"))
                .isEqualTo("custom");

        assertThat(GoogleDriveClientOperations.resolveFileName(null)).isEqualTo("file.bin");
        assertThat(GoogleDriveClientOperations.resolveFileName("plain.txt")).isEqualTo("plain.txt");
        assertThat(GoogleDriveClientOperations.resolveFileName("dir/")).isEqualTo("file.bin");
        assertThat(GoogleDriveClientOperations.resolveFileName("dir/sub/file.mp4"))
                .isEqualTo("file.mp4");
    }

    @SuppressWarnings("unchecked")
    @Test
    void googleDriveClient_httpSuccessAndErrorPaths() throws Exception {
        HttpClient http = mock(HttpClient.class);
        GoogleDriveClientOperations ops =
                new GoogleDriveClientOperations("test-aes-secret-key-123", http);
        ops.evictToken(null);
        ops.evictToken(99L);

        // encryptServiceAccountJson missing fields
        assertThatThrownBy(() -> ops.encryptServiceAccountJson("{\"client_email\":\"a@b\"}"))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> ops.encryptServiceAccountJson("{\"private_key\":\"x\"}"))
                .isInstanceOf(SystemException.class);

        String oauthCreds = ops.encryptOAuthCredentials("cid", "csec", "rtok");
        StorageDriveNode node = new StorageDriveNode();
        node.setId(null); // exercises node.getId() == null branches in accessToken &
        // ensureModuleFolder
        node.setAuthType(DriveAuthType.OAUTH2);
        node.setEncryptedCredentials(oauthCreds);
        node.setRootFolderId("root-123");
        node.setFolderCacheJson("{broken-json"); // exercises parseFolderCache catch branch

        // 1) ensureRootFolder existing not trashed -> returns "root-123" (line 233)
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(strResp(200, "{\"access_token\":\"tok1\",\"expires_in\":3600}", null))
                .thenReturn(strResp(200, "{\"id\":\"root-123\",\"trashed\":false}", null));
        assertThat(ops.ensureRootFolder(node)).isEqualTo("root-123");

        // 2) fetchAbout with non-numeric quota fields -> parseLongOrNull NumberFormatException
        // (line 699)
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(strResp(200, "{\"access_token\":\"tok1\",\"expires_in\":3600}", null))
                .thenReturn(
                        strResp(
                                200,
                                "{\"user\":{\"emailAddress\":\"u@g.com\"},\"storageQuota\":{\"limit\":\"notnum\",\"usage\":\"\",\"usageInDrive\":null}}",
                                null));
        DriveAboutInfo about = ops.fetchAbout(node);
        assertThat(about.email()).isEqualTo("u@g.com");
        assertThat(about.limitBytes()).isNull();

        // 3) fetchFreshToken empty access_token (line 611) & bad JSON credentials (line 616)
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(strResp(200, "{\"access_token\":\"\"}", null));
        assertThatThrownBy(() -> ops.fetchAbout(node)).isInstanceOf(SystemException.class);

        StorageDriveNode badCredNode = new StorageDriveNode();
        badCredNode.setAuthType(DriveAuthType.OAUTH2);
        badCredNode.setEncryptedCredentials(ops.encryptSecret("not-json"));
        assertThatThrownBy(() -> ops.fetchAbout(badCredNode)).isInstanceOf(SystemException.class);

        // 4) sendJson InterruptedException & IOException & 500 error (lines 671-675, 724)
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(strResp(500, "err", null));
        assertThatThrownBy(() -> ops.fetchAbout(node)).isInstanceOf(SystemException.class);

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenThrow(new IOException("net down"));
        assertThatThrownBy(() -> ops.fetchAbout(node)).isInstanceOf(SystemException.class);

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenThrow(new InterruptedException("stop"));
        assertThatThrownBy(() -> ops.fetchAbout(node)).isInstanceOf(SystemException.class);
        assertThat(Thread.interrupted()).isTrue(); // clear interrupt flag!

        // 5) uploadStream: creates subfolder under non-"root" parent (line 548), size=0 (line 303),
        // long key >110, blank contentType
        node.setId(5L);
        node.setFolderCacheJson("{bad");
        String longKey = "custom/" + "a".repeat(120) + ".bin";
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(strResp(200, "{\"access_token\":\"tok5\",\"expires_in\":3600}", null))
                .thenReturn(strResp(200, "{\"id\":\"root-123\",\"trashed\":false}", null))
                .thenReturn(strResp(200, "{\"files\":[]}", null)) // findSubfolder empty
                .thenReturn(
                        strResp(
                                200,
                                "{\"id\":\"sub-1\"}",
                                null)) // createFolder with parentId != "root"
                .thenReturn(
                        strResp(
                                200,
                                "",
                                Map.of("Location", List.of("https://upload.example/sess"))))
                .thenReturn(strResp(200, "{\"id\":\"file-1\",\"size\":\"0\"}", null));
        DriveUploadedFile uploaded =
                ops.uploadStream(node, longKey, " ", 0L, new ByteArrayInputStream(new byte[0]));
        assertThat(uploaded.driveFileId()).isEqualTo("file-1");

        // 6) uploadStream error branches: init 500 (line 285), missing Location (line 290), init
        // IOException/InterruptedException, put 500/IOException/InterruptedException
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(strResp(500, "fail", null));
        assertThatThrownBy(
                        () ->
                                ops.uploadStream(
                                        node,
                                        "custom/x.bin",
                                        "text/plain",
                                        3L,
                                        new ByteArrayInputStream("abc".getBytes())))
                .isInstanceOf(SystemException.class);

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(strResp(200, "", Map.of()));
        assertThatThrownBy(
                        () ->
                                ops.uploadStream(
                                        node,
                                        "custom/x.bin",
                                        "text/plain",
                                        3L,
                                        new ByteArrayInputStream("abc".getBytes())))
                .isInstanceOf(SystemException.class);

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenThrow(new IOException("init io"));
        assertThatThrownBy(
                        () ->
                                ops.uploadStream(
                                        node,
                                        "custom/x.bin",
                                        "text/plain",
                                        3L,
                                        new ByteArrayInputStream("abc".getBytes())))
                .isInstanceOf(SystemException.class);

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenThrow(new InterruptedException("init int"));
        assertThatThrownBy(
                        () ->
                                ops.uploadStream(
                                        node,
                                        "custom/x.bin",
                                        "text/plain",
                                        3L,
                                        new ByteArrayInputStream("abc".getBytes())))
                .isInstanceOf(SystemException.class);
        assertThat(Thread.interrupted()).isTrue();

        // Put phase errors
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(
                        strResp(
                                200,
                                "",
                                Map.of("Location", List.of("https://upload.example/sess"))))
                .thenReturn(strResp(503, "put err", null));
        assertThatThrownBy(
                        () ->
                                ops.uploadStream(
                                        node,
                                        "custom/x.bin",
                                        "text/plain",
                                        3L,
                                        new ByteArrayInputStream("abc".getBytes())))
                .isInstanceOf(SystemException.class);

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(
                        strResp(
                                200,
                                "",
                                Map.of("Location", List.of("https://upload.example/sess"))))
                .thenThrow(new IOException("put io"));
        assertThatThrownBy(
                        () ->
                                ops.uploadStream(
                                        node,
                                        "custom/x.bin",
                                        "text/plain",
                                        3L,
                                        new ByteArrayInputStream("abc".getBytes())))
                .isInstanceOf(SystemException.class);

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(
                        strResp(
                                200,
                                "",
                                Map.of("Location", List.of("https://upload.example/sess"))))
                .thenThrow(new InterruptedException("put int"));
        assertThatThrownBy(
                        () ->
                                ops.uploadStream(
                                        node,
                                        "custom/x.bin",
                                        "text/plain",
                                        3L,
                                        new ByteArrayInputStream("abc".getBytes())))
                .isInstanceOf(SystemException.class);
        assertThat(Thread.interrupted()).isTrue();

        // 7) headFile: 200 ok with blank registeredContentType, trashed=true, 500, IOException,
        // InterruptedException
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(
                        strResp(
                                200,
                                "{\"id\":\"f1\",\"size\":\"42\",\"mimeType\":\"image/png\",\"trashed\":false}",
                                null));
        Optional<ObjectMetadata> meta = ops.headFile(node, "f1", "");
        assertThat(meta).isPresent();
        assertThat(meta.get().contentType()).isEqualTo("image/png");

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(strResp(200, "{\"id\":\"f1\",\"trashed\":true}", null));
        assertThat(ops.headFile(node, "f1", "image/png")).isEmpty();

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(strResp(500, "err", null));
        assertThatThrownBy(() -> ops.headFile(node, "f1", "image/png"))
                .isInstanceOf(SystemException.class);

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenThrow(new IOException("io"));
        assertThatThrownBy(() -> ops.headFile(node, "f1", "image/png"))
                .isInstanceOf(SystemException.class);

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenThrow(new InterruptedException("int"));
        assertThatThrownBy(() -> ops.headFile(node, "f1", "image/png"))
                .isInstanceOf(SystemException.class);
        assertThat(Thread.interrupted()).isTrue();

        // 8) openStream & readHeader: 200 without fallbackContentType, 404, 500, IOException,
        // InterruptedException, readHeader IOException
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(
                        streamResp(
                                200,
                                new ByteArrayInputStream("hello".getBytes(StandardCharsets.UTF_8)),
                                Map.of(
                                        "Content-Type",
                                        List.of("video/mp4"),
                                        "Content-Length",
                                        List.of("5"))));
        try (ObjectStream os = ops.openStream(node, "f1", null, null)) {
            assertThat(os.contentType()).isEqualTo("video/mp4");
        }

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(streamResp(404, new ByteArrayInputStream(new byte[0]), Map.of()));
        assertThatThrownBy(() -> ops.openStream(node, "f1", "text/plain", "bytes=0-1"))
                .isInstanceOf(SystemException.class);

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(streamResp(500, new ByteArrayInputStream(new byte[0]), Map.of()));
        assertThatThrownBy(() -> ops.openStream(node, "f1", "text/plain", null))
                .isInstanceOf(SystemException.class);

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenThrow(new IOException("open io"));
        assertThatThrownBy(() -> ops.openStream(node, "f1", "text/plain", null))
                .isInstanceOf(SystemException.class);

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenThrow(new InterruptedException("open int"));
        assertThatThrownBy(() -> ops.openStream(node, "f1", "text/plain", null))
                .isInstanceOf(SystemException.class);
        assertThat(Thread.interrupted()).isTrue();

        InputStream failingStream = mock(InputStream.class);
        when(failingStream.readNBytes(64)).thenThrow(new IOException("read fail"));
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(streamResp(206, failingStream, Map.of()));
        assertThatThrownBy(() -> ops.readHeader(node, "f1", "image/jpeg"))
                .isInstanceOf(IllegalStateException.class);

        // 9) deleteFile: 200, 404, 500, IOException, InterruptedException
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(strResp(200, "", null));
        ops.deleteFile(node, "f1");

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(strResp(404, "", null));
        ops.deleteFile(node, "f1");

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenReturn(strResp(500, "", null));
        assertThatThrownBy(() -> ops.deleteFile(node, "f1")).isInstanceOf(SystemException.class);

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenThrow(new IOException("del io"));
        assertThatThrownBy(() -> ops.deleteFile(node, "f1")).isInstanceOf(SystemException.class);

        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenThrow(new InterruptedException("del int"));
        assertThatThrownBy(() -> ops.deleteFile(node, "f1")).isInstanceOf(SystemException.class);
        assertThat(Thread.interrupted()).isTrue();
    }

    // ==================== SarServiceImpl ====================

    @SuppressWarnings("unchecked")
    @Test
    void sarService_allMissedLinesAndBranches() {
        ISarMissionDao sarDao = mock(ISarMissionDao.class);
        IMissionDao missionDao = mock(IMissionDao.class);
        NotificationService notif = mock(NotificationService.class);
        WebhookService webhook = mock(WebhookService.class);
        PermissionService perm = mock(PermissionService.class);

        // Cover 2-arg & 4-arg constructors (lines 61-62, 69-70)
        SarServiceImpl minSvc = new SarServiceImpl(sarDao, missionDao);
        SarServiceImpl midSvc = new SarServiceImpl(sarDao, missionDao, notif, webhook);
        SarServiceImpl svc = new SarServiceImpl(sarDao, missionDao, notif, webhook, perm);

        Authentication auth = mock(Authentication.class);
        when(auth.isAuthenticated()).thenReturn(true);
        when(auth.getName()).thenReturn("pilot1");

        AppUser op = new AppUser();
        op.setId(11L);
        op.setUsername("pilot1");
        op.setFullName("Pilot One");
        AppUser cust = new AppUser();
        cust.setId(22L);
        cust.setUsername("cust1");

        Station st = new Station();
        st.setId(3L);
        st.setName("Base Alpha");
        st.setLatitude(10.5);
        st.setLongitude(106.5);

        Uav uav = new Uav("M30T", "UAV-SAR-99", "DJI");
        uav.setId(7L);
        uav.setStation(st);

        Mission mission = new Mission();
        mission.setId(100L);
        mission.setCode("MSN-SAR-1");
        mission.setTitle("Mountain Search");
        mission.setStatus(MissionStatus.IN_PROGRESS);
        mission.setPriority(MissionPriority.HIGH);
        mission.setOperator(op);
        mission.setCustomer(cust);
        mission.setUav(uav);

        // requireMissionAccess with permissionService == null -> AccessDenied (line 110)
        when(missionDao.findById(100L)).thenReturn(Optional.of(mission));
        assertThatThrownBy(
                        () ->
                                minSvc.registerSar(
                                        new SarMissionRequest(
                                                100L, "[]", 10.0, 106.0, 200.0, "114", 2, "note",
                                                null),
                                        auth))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> midSvc.listForCockpit(false, 0, 10, auth))
                .isInstanceOf(AccessDeniedException.class);

        // registerSar: mission not found (lines 142-144)
        when(missionDao.findById(999L)).thenReturn(Optional.empty());
        assertThatThrownBy(
                        () ->
                                svc.registerSar(
                                        new SarMissionRequest(
                                                999L, "[]", 10.0, 106.0, null, null, null, null,
                                                null),
                                        auth))
                .isInstanceOf(SystemException.class);

        // registerSar: new SAR creation (lines 166-174) with all optional fields populated
        when(sarDao.findByMissionId(100L)).thenReturn(Optional.empty());
        when(sarDao.saveAndFlush(any(SarMission.class))).thenAnswer(a -> a.getArgument(0));
        SarMissionResponse created =
                svc.registerSar(
                        new SarMissionRequest(
                                100L, "[[10,106]]", 10.1, 106.1, 300.0, "114", 3, "urgent", null),
                        auth);
        assertThat(created).isNotNull();

        // registerSar: existing SAR with null optional fields on DRAFT mission (no expectedVersion
        // needed)
        mission.setStatus(MissionStatus.DRAFT);
        SarMission existingSar = new SarMission();
        existingSar.setId(50L);
        existingSar.setMission(mission);
        existingSar.setSarStatus(SarStatus.SEARCHING);
        existingSar.setVersion(2L);
        when(sarDao.findByMissionId(100L)).thenReturn(Optional.of(existingSar));
        svc.registerSar(
                new SarMissionRequest(100L, "[]", 10.0, 106.0, null, null, null, null, null), auth);

        // requireSarTransition: SUSPENDED -> SEARCHING (line 217) & non-IN_PROGRESS rejection (line
        // 227)
        SarServiceImpl.requireSarTransition(
                SarStatus.SUSPENDED, SarStatus.SEARCHING, MissionStatus.IN_PROGRESS);
        SarServiceImpl.requireSarTransition(null, SarStatus.SUSPENDED, MissionStatus.CONFIRMED);
        assertThatThrownBy(
                        () ->
                                SarServiceImpl.requireSarTransition(
                                        SarStatus.SUSPENDED,
                                        SarStatus.TARGET_LOCATED,
                                        MissionStatus.CONFIRMED))
                .isInstanceOf(SystemException.class);

        // listForCockpit: unauthenticated, USER_MANAGE=true, includeClosed=true, toCockpit with &
        // without station/uav/status/priority/operator
        assertThatThrownBy(() -> svc.listForCockpit(false, 0, 10, null))
                .isInstanceOf(AccessDeniedException.class);
        Authentication unauth = mock(Authentication.class);
        when(unauth.isAuthenticated()).thenReturn(false);
        assertThatThrownBy(() -> svc.listForCockpit(false, 0, 10, unauth))
                .isInstanceOf(AccessDeniedException.class);

        when(perm.has(auth, "MISSION_VIEW_ALL")).thenReturn(false);
        when(perm.has(auth, "USER_MANAGE")).thenReturn(true);
        SarMission bareSar = new SarMission();
        bareSar.setId(51L);
        bareSar.setLkpLatitude(10.0);
        bareSar.setLkpLongitude(106.0);
        Mission bareMission = new Mission();
        bareMission.setId(101L);
        bareMission.setStatus(null);
        bareSar.setMission(bareMission);
        when(sarDao.findAll(any(HibernateSpecification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(existingSar, bareSar)));
        List<SarCockpitMissionResponse> cockpit = svc.listForCockpit(true, 0, 20, auth);
        assertThat(cockpit).hasSize(2);
        assertThat(cockpit.get(0).stationName()).isEqualTo("Base Alpha");
        assertThat(cockpit.get(1).stationName()).isNull();

        // getByMissionId: found (lines 331-332) & not found (line 328)
        when(sarDao.findByMissionId(100L)).thenReturn(Optional.of(existingSar));
        assertThat(svc.getByMissionId(100L, auth)).isNotNull();
        when(sarDao.findByMissionId(404L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> svc.getByMissionId(404L, auth))
                .isInstanceOf(SystemException.class);

        // updateSarStatus: not found (line 342), null status, same status no-op
        assertThatThrownBy(() -> svc.updateSarStatus(404L, SarStatus.SUSPENDED, auth))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> svc.updateSarStatus(100L, null, auth))
                .isInstanceOf(SystemException.class);
        assertThat(svc.updateSarStatus(100L, SarStatus.SEARCHING, auth)).isNotNull();

        // requestReturnToHome: QUEUED vs UNCONFIGURED & sarStatus != SEARCHING
        when(webhook.dispatchEvent(eq("SAR_RTH_REQUESTED"), any())).thenReturn("QUEUED");
        existingSar.setSarStatus(SarStatus.SUSPENDED);
        RescueDispatchResponse rth = svc.requestReturnToHome(100L, auth);
        assertThat(rth.status()).isEqualTo("QUEUED");

        // generateFlightPlan with custom sweepWidth, maxLegs, cruiseSpeed AND out-of-range values
        SarFlightPlanResponse fp1 =
                svc.generateFlightPlan(
                        new SarFlightPlanRequest(100L, 10.0, 106.0, 30.0, 4, 15.0), auth);
        assertThat(fp1.waypoints()).hasSize(5);
        SarFlightPlanResponse fp2 =
                svc.generateFlightPlan(
                        new SarFlightPlanRequest(100L, 10.0, 106.0, 2.0, 50, 0.5), auth);
        assertThat(fp2.waypoints()).hasSize(11);

        // evaluateTelemetry:
        // 1) WARNING_PREPARE_RTH inside geofence (lines 447, 468)
        List<List<Double>> square =
                List.of(
                        List.of(10.0, 106.0),
                        List.of(10.0, 107.0),
                        List.of(11.0, 107.0),
                        List.of(11.0, 106.0));
        TelemetryEvaluateResponse warnBat =
                svc.evaluateTelemetry(
                        new TelemetryEvaluateRequest(
                                100L,
                                "UAV-SAR-99",
                                10.5,
                                106.5,
                                10.5,
                                106.5,
                                25.0,
                                0.0,
                                0.0,
                                -1.0,
                                square),
                        auth);
        assertThat(warnBat.rthStatus()).isEqualTo("WARNING_PREPARE_RTH");
        assertThat(warnBat.recommendation()).contains("CAUTION");

        // 2) Outside geofence with SAFE battery (line 460) + webhook QUEUED + operator null ->
        // falls back to customerId
        mission.setOperator(null);
        when(webhook.dispatchEvent(eq("GEOFENCE_BREACH"), any())).thenReturn("QUEUED");
        TelemetryEvaluateResponse geoBreach =
                svc.evaluateTelemetry(
                        new TelemetryEvaluateRequest(
                                100L,
                                "UAV-SAR-99",
                                20.0,
                                120.0,
                                20.0,
                                120.0,
                                90.0,
                                12.0,
                                2.0,
                                15.0,
                                square),
                        auth);
        assertThat(geoBreach.insideGeofence()).isFalse();
        assertThat(geoBreach.recommendation()).contains("outside designated SAR geofence");
        assertThat(geoBreach.alertDispatched()).isTrue();

        // 3) Invalid uavCode mismatch
        assertThatThrownBy(
                        () ->
                                svc.evaluateTelemetry(
                                        new TelemetryEvaluateRequest(
                                                100L, null, 10.5, 106.5, 10.5, 106.5, 90.0, 12.0,
                                                null, null, null),
                                        auth))
                .isInstanceOf(SystemException.class);

        // 4) isPointInsideGeofence with null/short vertices
        assertThat(
                        SarServiceImpl.isPointInsideGeofence(
                                10.5,
                                106.5,
                                java.util.Arrays.asList(null, List.of(10.0), List.of(10.0, 106.0))))
                .isFalse();

        // dispatchRescueCoordinates: updates SAR status to TARGET_LOCATED (lines 509-511), sends
        // notification & catches RuntimeException (lines 533-552)
        when(webhook.dispatchEvent(eq("SAR_EMERGENCY_TRIGGERED"), any())).thenReturn("QUEUED");
        doThrow(new RuntimeException("notif down")).when(notif).sendNotification(any());
        RescueDispatchResponse rescue =
                svc.dispatchRescueCoordinates(
                        100L, new RescueDispatchRequest(Map.of("coordinates", "10.1,106.1")), auth);
        assertThat(rescue.status()).isEqualTo("QUEUED");
        assertThat(existingSar.getSarStatus()).isEqualTo(SarStatus.TARGET_LOCATED);

        // requiredMission with null id
        assertThatThrownBy(() -> svc.dispatchRescueCoordinates(null, null, auth))
                .isInstanceOf(SystemException.class);
    }

    // ==================== StoragePoolServiceImpl ====================

    @SuppressWarnings("unchecked")
    @Test
    void storagePoolService_allMissedLinesAndBranches() throws Exception {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        IStorageDriveNodeDao driveNodes = mock(IStorageDriveNodeDao.class);
        IStorageDriveObjectDao driveObjects = mock(IStorageDriveObjectDao.class);
        IMediaAssetDao mediaAssets = mock(IMediaAssetDao.class);
        ISystemConfigurationDao settings = mock(ISystemConfigurationDao.class);
        StorageAllocationOperations allocator = mock(StorageAllocationOperations.class);
        GoogleDriveClientOperations driveClient = mock(GoogleDriveClientOperations.class);
        HybridObjectStorageServiceImpl hybridStorage = mock(HybridObjectStorageServiceImpl.class);
        S3CompatibleStorageService r2Delegate = mock(S3CompatibleStorageService.class);
        AuditLogService audit = mock(AuditLogService.class);
        NotificationBroadcastOperations notifBroadcast =
                mock(NotificationBroadcastOperations.class);

        when(hybridStorage.r2Delegate()).thenReturn(r2Delegate);
        when(allocator.baseUriBuilder())
                .thenAnswer(a -> UriComponentsBuilder.fromUriString("https://api.uav.vn"));
        when(jdbc.queryForMap(anyString())).thenReturn(Map.of("cnt", 0L, "total_bytes", 0L));

        // 1) Constructor with null envClientId/Secret/publicAppUrl & saveOAuthConfig without secret
        // -> throws DRIVE_OAUTH_SECRET_REQUIRED (lines 247-248, 779-784)
        StoragePoolServiceImpl svcNoEnv =
                new StoragePoolServiceImpl(
                        jdbc,
                        driveNodes,
                        driveObjects,
                        mediaAssets,
                        settings,
                        allocator,
                        driveClient,
                        hybridStorage,
                        audit,
                        null,
                        null,
                        "  ",
                        "https://a.uav.vn, , https://b.uav.vn");
        ReflectionTestUtils.setField(svcNoEnv, "notificationBroadcast", notifBroadcast);

        when(settings.findByConfigKey(anyString())).thenReturn(Optional.empty());
        assertThatThrownBy(
                        () ->
                                svcNoEnv.saveOAuthConfig(
                                        new GoogleOAuthConfigRequest("cid-1", ""), "admin"))
                .isInstanceOf(SystemException.class);

        // createOAuthAuthorizeUrl when OAuth not configured -> throws DRIVE_OAUTH_NOT_CONFIGURED
        // (lines 779-782)
        assertThatThrownBy(() -> svcNoEnv.createOAuthAuthorizeUrl(null, "admin"))
                .isInstanceOf(SystemException.class);

        // 2) DB OAuth credentials resolution (lines 773-774) + completeOAuthCallback existing node
        // matching requestedRoot (lines 325-330)
        SystemConfiguration cidCfg =
                SystemConfigurationOperations.create("k1", "db-cid", "STORAGE", null, "a");
        SystemConfiguration secCfg =
                SystemConfigurationOperations.create("k2", "enc-sec", "STORAGE", null, "a");
        when(settings.findByConfigKey(StorageAllocationOperations.KEY_OAUTH_CLIENT_ID))
                .thenReturn(Optional.of(cidCfg));
        when(settings.findByConfigKey(StorageAllocationOperations.KEY_OAUTH_CLIENT_SECRET_ENC))
                .thenReturn(Optional.of(secCfg));
        when(driveClient.decryptSecret("enc-sec")).thenReturn("db-secret");

        String statePayload =
                Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString(
                                "{\"redirectUri\":\"https://api.uav.vn/cb\",\"rootFolderId\":\"rf-1\",\"returnOrigin\":\"https://a.uav.vn\",\"actor\":\"admin\",\"exp\":4102444800}"
                                        .getBytes(StandardCharsets.UTF_8));
        when(allocator.verifyOAuthState(statePayload, "sig1")).thenReturn(true);
        when(driveClient.exchangeAuthorizationCode(
                        "db-cid", "db-secret", "code1", "https://api.uav.vn/cb"))
                .thenReturn("ref1");
        when(driveClient.encryptOAuthCredentials("db-cid", "db-secret", "ref1"))
                .thenReturn("enc-cred");
        when(driveClient.fetchAbout(any()))
                .thenReturn(new DriveAboutInfo("drive@uav.vn", 1000L, 100L, 50L));
        StorageDriveNode existing = new StorageDriveNode();
        existing.setId(7L);
        existing.setCode("DRV-7");
        existing.setRootFolderId("rf-1");
        when(driveNodes.findByAccountEmailIgnoreCase("drive@uav.vn"))
                .thenReturn(Optional.of(existing));
        when(driveNodes.save(any())).thenAnswer(a -> a.getArgument(0));

        URI callbackUri = svcNoEnv.completeOAuthCallback("code1", statePayload + ".sig1", null);
        assertThat(callbackUri.toString()).contains("driveConnected=DRV-7");

        // 3) createNode OAuth with explicit clientId & clientSecret (line 396) & syncNode generic
        // RuntimeException (line 473)
        when(driveClient.encryptOAuthCredentials("my-cid", "my-sec", "my-ref")).thenReturn("enc2");
        StorageDriveNodeResponse created =
                svcNoEnv.createNode(
                        new StorageDriveNodeCreateRequest(
                                "Node 1",
                                DriveAuthType.OAUTH2,
                                "my-cid",
                                "my-sec",
                                "my-ref",
                                null,
                                null,
                                null,
                                null,
                                null),
                        "admin");
        assertThat(created).isNotNull();

        // updateNode with unchanged rootFolderId, disabled node, empty rootFolderId
        existing.setEnabled(false);
        when(driveNodes.findById(7L)).thenReturn(Optional.of(existing));
        svcNoEnv.updateNode(
                7L,
                new StorageDriveNodeUpdateRequest("Node 1b", false, 50, 85, "ALL", ""),
                "admin");

        // syncNode with non-SystemException RuntimeException -> sets lastError = RuntimeException
        // simple name (line 473)
        when(driveClient.fetchAbout(existing)).thenThrow(new IllegalStateException("boom"));
        StorageDriveNodeResponse synced = svcNoEnv.syncNode(7L, "admin");
        assertThat(synced.healthStatus()).isEqualTo(DriveNodeHealth.DOWN);

        // findNode not found (line 743)
        when(driveNodes.findById(404L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> svcNoEnv.deleteNode(404L, "admin"))
                .isInstanceOf(SystemException.class);

        // 4) migrateFromR2: disabled target node (line 510), row failure + success + hybrid
        // r2Delegate (line 669),
        //    size mismatch (lines 688-689), deleteSourceFromR2 exception (lines 715-716), fallback
        // node selection (lines 727-733)
        assertThatThrownBy(
                        () ->
                                svcNoEnv.migrateFromR2(
                                        new StorageR2MigrationRequest(5, true, 7L), "admin"))
                .isInstanceOf(SystemException.class);

        // Fallback selectAnyEligibleDriveNode when allocator.selectNode is empty -> throws
        // DRIVE_POOL_EMPTY (lines 727-735)
        when(allocator.selectNode(anyString(), any(), anyLong())).thenReturn(Optional.empty());
        when(driveNodes.findByEnabledTrueOrderByPriorityWeightDescIdAsc()).thenReturn(List.of());
        when(jdbc.query(anyString(), any(RowMapper.class), any(Object[].class)))
                .thenAnswer(
                        inv -> {
                            RowMapper<?> rm = inv.getArgument(1);
                            ResultSet rs1 = mock(ResultSet.class);
                            when(rs1.getString("object_key")).thenReturn("media/k1.jpg");
                            when(rs1.getString("content_type")).thenReturn("image/jpeg");
                            when(rs1.getLong("size_bytes")).thenReturn(100L);
                            return List.of(rm.mapRow(rs1, 0));
                        });
        StorageR2MigrationResponse failedMig = svcNoEnv.migrateFromR2(null, "admin");
        assertThat(failedMig.failedCount()).isEqualTo(1);
        verify(notifBroadcast)
                .notifyAdmins(
                        org.mockito.ArgumentMatchers.isNull(),
                        anyString(),
                        anyString(),
                        any(),
                        eq("STORAGE"),
                        any());

        // Now provide an eligible node via fallback list, test IOException (lines 681-682), size
        // mismatch (lines 688-689), and success with r2 delete error (lines 715-716)
        StorageDriveNode activeNode = new StorageDriveNode();
        activeNode.setId(8L);
        activeNode.setCode("VERY-LONG-NODE-CODE-123456789012345");
        activeNode.setEnabled(true);
        activeNode.setHealthStatus(DriveNodeHealth.UP);
        activeNode.setQuotaLimitBytes(10_000_000L);
        activeNode.setQuotaUsedBytes(0L);
        activeNode.setMaxUsagePercent(95);
        when(driveNodes.findByEnabledTrueOrderByPriorityWeightDescIdAsc())
                .thenReturn(List.of(activeNode));

        // IOException during stream close
        InputStream badClose = mock(InputStream.class);
        doThrow(new IOException("close fail")).when(badClose).close();
        when(r2Delegate.openStream("media/k1.jpg", null))
                .thenReturn(new ObjectStream(badClose, "image/jpeg", -1L, null, null, null));
        when(driveClient.uploadStream(
                        eq(activeNode), eq("media/k1.jpg"), eq("image/jpeg"), eq(100L), any()))
                .thenReturn(
                        new DriveUploadedFile("df1", "fld", "media", "k1.jpg", "image/jpeg", 100L));
        StorageR2MigrationResponse ioFailMig =
                svcNoEnv.migrateFromR2(new StorageR2MigrationRequest(10, true, null), "admin");
        assertThat(ioFailMig.failedCount()).isEqualTo(1);

        // Size mismatch deletes uploaded drive file
        when(r2Delegate.openStream("media/k1.jpg", null))
                .thenReturn(
                        new ObjectStream(
                                new ByteArrayInputStream(new byte[10]),
                                "image/jpeg",
                                10L,
                                null,
                                null,
                                null));
        when(driveClient.uploadStream(
                        eq(activeNode), eq("media/k1.jpg"), eq("image/jpeg"), eq(10L), any()))
                .thenReturn(
                        new DriveUploadedFile("df2", "fld", "media", "k1.jpg", "image/jpeg", 50L));
        StorageR2MigrationResponse mismatchMig =
                svcNoEnv.migrateFromR2(new StorageR2MigrationRequest(10, true, null), "admin");
        assertThat(mismatchMig.failedCount()).isEqualTo(1);
        verify(driveClient).deleteFile(activeNode, "df2");

        // Success + mediaAsset update (tag > 30 chars) + deleteObject throws RuntimeException
        // (lines 715-716)
        when(r2Delegate.openStream("media/k1.jpg", null))
                .thenReturn(
                        new ObjectStream(
                                new ByteArrayInputStream(new byte[100]),
                                "image/jpeg",
                                100L,
                                null,
                                null,
                                null));
        when(driveClient.uploadStream(
                        eq(activeNode), eq("media/k1.jpg"), eq("image/jpeg"), eq(100L), any()))
                .thenReturn(
                        new DriveUploadedFile("df3", "fld", "media", "k1.jpg", "image/jpeg", 100L));
        MediaAsset asset = new MediaAsset();
        when(mediaAssets.findByObjectKey("media/k1.jpg")).thenReturn(Optional.of(asset));
        doThrow(new RuntimeException("r2 delete err"))
                .when(r2Delegate)
                .deleteObject("media/k1.jpg");
        StorageR2MigrationResponse okMig =
                svcNoEnv.migrateFromR2(new StorageR2MigrationRequest(10, true, null), "admin");
        assertThat(okMig.migratedCount()).isEqualTo(1);
        assertThat(asset.getStorageProvider()).hasSize(30);

        // 5) migrateSingleFile: TRAINING empty (lines 598-604), MEDIA empty (lines 613-619),
        // TRAINING found
        when(jdbc.query(anyString(), any(RowMapper.class), any(Object[].class)))
                .thenReturn(List.of());
        assertThatThrownBy(() -> svcNoEnv.migrateSingleFile("TRAINING:10", false, "admin"))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> svcNoEnv.migrateSingleFile("MEDIA:10", false, "admin"))
                .isInstanceOf(SystemException.class);

        when(jdbc.query(anyString(), any(RowMapper.class), any(Object[].class)))
                .thenAnswer(
                        inv -> {
                            RowMapper<?> rm = inv.getArgument(1);
                            ResultSet rs = mock(ResultSet.class);
                            when(rs.getString("object_key")).thenReturn("media/k1.jpg");
                            when(rs.getString("content_type")).thenReturn("image/jpeg");
                            when(rs.getLong("size_bytes")).thenReturn(100L);
                            return List.of(rm.mapRow(rs, 0));
                        });
        when(driveObjects.existsByObjectKey("media/k1.jpg")).thenReturn(true);
        assertThat(svcNoEnv.migrateSingleFile("TRAINING:10", false, "admin").migratedCount())
                .isZero();
        assertThat(svcNoEnv.migrateSingleFile("MEDIA:10", false, "admin").migratedCount()).isZero();
    }
}
