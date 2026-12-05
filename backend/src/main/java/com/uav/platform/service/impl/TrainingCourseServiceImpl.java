package com.uav.platform.service.impl;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.uav.platform.dao.ITrainingAssetDao;
import com.uav.platform.dao.ITrainingDocumentDao;
import com.uav.platform.dao.ITrainingLessonDao;
import com.uav.platform.dao.ITrainingLessonProgressDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.IUserTrainingProgressDao;
import com.uav.platform.dto.record.IdCountRow;
import com.uav.platform.dto.record.ObjectStream;
import com.uav.platform.dto.record.TrainingCourseState;
import com.uav.platform.dto.request.UpdateLessonProgressRequest;
import com.uav.platform.dto.response.TrainingCourseDetailResponse;
import com.uav.platform.dto.response.TrainingCourseSummaryResponse;
import com.uav.platform.dto.response.TrainingLessonDetailResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.TrainingAsset;
import com.uav.platform.entity.TrainingDocument;
import com.uav.platform.entity.TrainingLesson;
import com.uav.platform.entity.TrainingLessonProgress;
import com.uav.platform.entity.TrainingLessonResource;
import com.uav.platform.entity.TrainingLessonSlide;
import com.uav.platform.entity.UserTrainingProgress;
import com.uav.platform.enums.TrainingAssetStatus;
import com.uav.platform.enums.TrainingLessonType;
import com.uav.platform.enums.UserRole;
import com.uav.platform.error.SystemException;
import com.uav.platform.security.AuthCookieHelper;
import com.uav.platform.service.ObjectStorageService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.TrainingCourseProgress;
import com.uav.platform.service.TrainingCourseRecords;
import com.uav.platform.service.TrainingCourseService;
import com.uav.platform.service.TrainingDocumentUrls;
import com.uav.platform.service.TrainingMediaUrls;
import com.uav.platform.service.TrainingVideoUrls;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
public class TrainingCourseServiceImpl implements TrainingCourseService {

    static final String DEFAULT_SECTION = "Nội dung";
    private static final Set<String> VALID_PORTALS = Set.of("CUSTOMER", "OPERATIONS", "ADMIN");
    private static final int STREAM_BUFFER_SIZE = 65_536;

    private final ITrainingDocumentDao documents;
    private final ITrainingLessonDao lessons;
    private final ITrainingLessonProgressDao lessonProgress;
    private final IUserTrainingProgressDao courseProgress;
    private final ITrainingAssetDao assets;
    private final IUserDao users;
    private final TrainingMediaUrls mediaUrls;
    private final PermissionService permissionService;
    private final ObjectStorageService storage;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public TrainingCourseServiceImpl(
            ITrainingDocumentDao documents,
            ITrainingLessonDao lessons,
            ITrainingLessonProgressDao lessonProgress,
            IUserTrainingProgressDao courseProgress,
            ITrainingAssetDao assets,
            IUserDao users,
            TrainingMediaUrls mediaUrls) {
        this(
                documents,
                lessons,
                lessonProgress,
                courseProgress,
                assets,
                users,
                mediaUrls,
                null,
                null);
    }

    @Autowired
    public TrainingCourseServiceImpl(
            ITrainingDocumentDao documents,
            ITrainingLessonDao lessons,
            ITrainingLessonProgressDao lessonProgress,
            IUserTrainingProgressDao courseProgress,
            ITrainingAssetDao assets,
            IUserDao users,
            TrainingMediaUrls mediaUrls,
            PermissionService permissionService,
            ObjectStorageService storage) {
        this.documents = documents;
        this.lessons = lessons;
        this.lessonProgress = lessonProgress;
        this.courseProgress = courseProgress;
        this.assets = assets;
        this.users = users;
        this.mediaUrls = mediaUrls;
        this.permissionService = permissionService;
        this.storage = storage;
    }

    @Override
    @Transactional(readOnly = true)
    public List<TrainingCourseSummaryResponse> listCourses(
            String portal, Authentication authentication) {
        AppUser user = resolveUser(authentication);
        boolean manager = canManage(user, authentication);
        String requested = normalizePortal(portal);
        String resolved =
                TrainingServiceImpl.portalsFor(user, manager).contains(requested)
                        ? requested
                        : TrainingServiceImpl.defaultPortal(user);
        List<TrainingDocument> docs;
        if (manager) {
            docs = documents.findByTargetPortalOrderBySortOrderAscIdAsc(resolved);
            if (docs == null || docs.isEmpty()) {
                docs = documents.findByTargetPortalAndActiveTrueOrderBySortOrderAscIdAsc(resolved);
            }
        } else {
            docs = documents.findByTargetPortalAndActiveTrueOrderBySortOrderAscIdAsc(resolved);
        }
        if (docs.isEmpty()) return List.of();

        List<Long> docIds = docs.stream().map(TrainingDocument::getId).toList();
        Map<Long, List<TrainingLesson>> lessonsByDoc =
                lessons.findByDocumentIdInAndActiveTrueOrderBySortOrderAscIdAsc(docIds).stream()
                        .collect(
                                Collectors.groupingBy(
                                        l -> l.getDocument().getId(),
                                        LinkedHashMap::new,
                                        Collectors.toList()));
        List<Long> lessonIds =
                lessonsByDoc.values().stream()
                        .flatMap(List::stream)
                        .map(TrainingLesson::getId)
                        .toList();
        Map<Long, TrainingLessonProgress> progress = loadLessonProgress(user, lessonIds);
        Map<Long, UserTrainingProgress> records = new HashMap<>();
        if (user != null)
            for (UserTrainingProgress record : courseProgress.findByUserId(user.getId()))
                if (record.getDocument() != null) records.put(record.getDocument().getId(), record);
        Map<Long, TrainingAsset> covers =
                loadAssets(
                        docs.stream()
                                .map(TrainingDocument::getCoverAssetId)
                                .filter(java.util.Objects::nonNull)
                                .toList());

        List<TrainingCourseSummaryResponse> result = new ArrayList<>();
        for (TrainingDocument doc : docs) {
            TrainingCourseState state =
                    new TrainingCourseState(
                            doc,
                            lessonsByDoc.getOrDefault(doc.getId(), List.of()),
                            progress,
                            records.get(doc.getId()));
            result.add(summary(state, mediaUrls.signedGet(covers.get(doc.getCoverAssetId()))));
        }
        return result;
    }

    @Override
    @Transactional(readOnly = true)
    public TrainingCourseDetailResponse getCourse(
            String codeOrSlug, Authentication authentication) {
        if (!StringUtils.hasText(codeOrSlug)) throw courseNotFound();
        String key = codeOrSlug.trim();
        TrainingDocument doc =
                documents
                        .findByCodeIgnoreCaseOrSlugIgnoreCase(key, key)
                        .orElseThrow(TrainingCourseServiceImpl::courseNotFound);
        AppUser user = resolveUser(authentication);
        boolean manager = canManage(user, authentication);
        if (!readable(doc, user, manager)) throw courseNotFound();
        TrainingCourseState state = loadState(doc, user);
        TrainingCourseSummaryResponse s = summary(state, coverUrl(doc));
        Map<Long, Integer> resourceCounts =
                resourceCounts(state.lessons().stream().map(TrainingLesson::getId).toList());

        List<TrainingCourseDetailResponse.Section> sections = new ArrayList<>();
        Map<String, List<TrainingCourseDetailResponse.LessonItem>> bySection =
                new LinkedHashMap<>();
        for (TrainingLesson lesson : state.lessons()) {
            bySection
                    .computeIfAbsent(sectionTitle(lesson), k -> new ArrayList<>())
                    .add(
                            new TrainingCourseDetailResponse.LessonItem(
                                    lesson.getId(),
                                    lesson.getTitle(),
                                    lesson.getType().name(),
                                    lesson.getDurationMinutes(),
                                    isCompleted(state.progress().get(lesson.getId())),
                                    resourceCounts.getOrDefault(lesson.getId(), 0)));
        }
        bySection.forEach(
                (title, items) ->
                        sections.add(new TrainingCourseDetailResponse.Section(title, items)));

        return TrainingCourseDetailResponse.builder()
                .id(s.id())
                .code(s.code())
                .slug(s.slug())
                .title(s.title())
                .summary(s.summary())
                .category(s.category())
                .level(s.level())
                .targetPortal(s.targetPortal())
                .isMandatory(s.isMandatory())
                .estimatedMinutes(s.estimatedMinutes())
                .coverUrl(s.coverUrl())
                .lessonCount(s.lessonCount())
                .videoCount(s.videoCount())
                .documentCount(s.documentCount())
                .completedLessons(s.completedLessons())
                .progressPercent(s.progressPercent())
                .status(s.status())
                .overviewMarkdown(doc.getContentMarkdown())
                .checklistSteps(
                        parseList(doc.getChecklistJson(), new TypeReference<List<String>>() {}))
                .checkedSteps(
                        state.record() == null
                                ? List.of()
                                : parseList(
                                        state.record().getCheckedStepsJson(),
                                        new TypeReference<List<Integer>>() {}))
                .sections(sections)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public TrainingCourseSummaryResponse getCourseSummary(
            Long courseId, Authentication authentication) {
        TrainingDocument doc =
                documents.findById(courseId).orElseThrow(TrainingCourseServiceImpl::courseNotFound);
        // Authoring callers already hold USER_PERMISSION_MANAGE, so the portal rule does not apply
        // here.
        return summary(loadState(doc, resolveUser(authentication)), coverUrl(doc));
    }

    @Override
    @Transactional(readOnly = true)
    public TrainingLessonDetailResponse getLesson(Long lessonId, Authentication authentication) {
        AppUser user = resolveUser(authentication);
        boolean manager = canManage(user, authentication);
        TrainingLesson lesson = readableLesson(lessonId, user, manager);
        TrainingLessonProgress progress =
                user == null
                        ? null
                        : lessonProgress
                                .findByUserIdAndLessonId(user.getId(), lesson.getId())
                                .orElse(null);
        return lessonDetail(lesson, progress, true);
    }

    @Override
    @Transactional
    public TrainingLessonDetailResponse updateLessonProgress(
            Long lessonId, UpdateLessonProgressRequest request, Authentication authentication) {
        AppUser user = resolveUserRequired(authentication);
        boolean manager = canManage(user, authentication);
        TrainingLesson lesson = readableLesson(lessonId, user, manager);
        Integer position = request == null ? null : request.positionSeconds();
        if (position != null && position < 0)
            throw SystemException.badRequest(
                            "Vị trí video không hợp lệ.", "TRAINING_PROGRESS_INVALID")
                    .at("positionSeconds");
        // Only an explicit true changes completion; false or a missing value never un-completes a
        // lesson
        // (video players send their position with completed=false all the time).
        boolean complete = request != null && Boolean.TRUE.equals(request.completed());
        lessonProgress.upsertProgress(
                user.getId(),
                lesson.getId(),
                complete,
                position != null,
                position == null ? 0 : position);
        TrainingLessonProgress saved =
                lessonProgress.findByUserIdAndLessonId(user.getId(), lesson.getId()).orElse(null);
        if (!complete) {
            // A position-only save cannot change the course status: skip the record sync and do not
            // re-sign the media URLs (they come back null; the response shape is unchanged).
            return lessonDetail(lesson, saved, false);
        }
        syncCourseRecord(lesson.getDocument(), user);
        return lessonDetail(lesson, saved, true);
    }

    /**
     * Keeps the existing course record in step with lesson progress (see {@link
     * TrainingCourseProgress#recordStatus}), so the old overview counters stay correct. The record row is created
     * with an insert that ignores a concurrent duplicate, then updated.
     */
    private void syncCourseRecord(TrainingDocument doc, AppUser user) {
        UserTrainingProgress existing =
                courseProgress.findByUserIdAndDocumentId(user.getId(), doc.getId()).orElse(null);
        if (existing == null) {
            courseProgress.insertIfAbsent(user.getId(), doc.getId());
            existing =
                    courseProgress
                            .findByUserIdAndDocumentId(user.getId(), doc.getId())
                            .orElse(null);
        }
        UserTrainingProgress record = existing;
        if (record == null) {
            record = new UserTrainingProgress();
            record.setUser(user);
            record.setDocument(doc);
            record.setStatus(TrainingCourseProgress.NOT_STARTED);
        }
        TrainingCourseState state = loadState(doc, user, record);
        int checklistSize = TrainingCourseRecords.checklistSize(doc);
        String next =
                TrainingCourseProgress.recordStatus(
                        record.getStatus(),
                        state.completedLessons(),
                        state.lessons().size(),
                        checklistSize,
                        TrainingCourseRecords.checkedCount(
                                record.getCheckedStepsJson(), checklistSize),
                        state.anyActivity());
        TrainingCourseRecords.apply(record, next);
        record.setLastViewedAt(OffsetDateTime.now());
        courseProgress.save(record);
    }

    @Override
    @Transactional(readOnly = true)
    public ResponseEntity<StreamingResponseBody> streamAsset(
            Long assetId,
            String range,
            boolean headOnly,
            Long exp,
            String sig,
            Authentication authentication) {
        boolean validSignature = mediaUrls.verifySignature("GET", assetId, exp, sig);
        AppUser user = resolveUser(authentication);
        boolean authenticated =
                (authentication != null && authentication.isAuthenticated()) || user != null;
        if (!validSignature && !authenticated) {
            throw SystemException.forbidden(
                    "Liên kết tệp đào tạo không hợp lệ hoặc đã hết hạn.",
                    "TRAINING_ASSET_FORBIDDEN");
        }
        TrainingAsset asset =
                assets.findById(assetId)
                        .orElseThrow(
                                () ->
                                        SystemException.notFound(
                                                "Không tìm thấy tệp đào tạo.",
                                                "TRAINING_ASSET_NOT_FOUND"));
        if (asset.getStatus() != TrainingAssetStatus.READY) {
            throw SystemException.notFound(
                    "Không tìm thấy tệp đào tạo.", "TRAINING_ASSET_NOT_FOUND");
        }
        if (storage == null) {
            throw SystemException.serviceUnavailable(
                    "Kho lưu trữ tệp chưa sẵn sàng.", "TRAINING_STORAGE_UNAVAILABLE");
        }

        String normalizedRange = StringUtils.hasText(range) ? range.trim() : null;
        HttpHeaders headers = new HttpHeaders();
        headers.set(HttpHeaders.ACCEPT_RANGES, "bytes");
        headers.set(HttpHeaders.CACHE_CONTROL, "private, max-age=3600");
        headers.setContentDisposition(
                ContentDisposition.inline()
                        .filename(asset.getFileName(), StandardCharsets.UTF_8)
                        .build());

        if (headOnly && normalizedRange == null) {
            headers.setContentType(parseMediaType(asset.getContentType()));
            if (asset.getSizeBytes() != null && asset.getSizeBytes() >= 0) {
                headers.setContentLength(asset.getSizeBytes());
            }
            return new ResponseEntity<>(out -> {}, headers, HttpStatus.OK);
        }

        ObjectStream objectStream;
        try {
            objectStream = storage.openStream(asset.getObjectKey(), normalizedRange);
        } catch (RuntimeException ex) {
            log.warn("Cannot stream training asset {}: {}", asset.getObjectKey(), ex.getMessage());
            throw SystemException.serviceUnavailable(
                    "Không thể đọc tệp đào tạo từ kho lưu trữ.", "TRAINING_STORAGE_UNAVAILABLE");
        }

        String contentType =
                StringUtils.hasText(objectStream.contentType())
                        ? objectStream.contentType()
                        : asset.getContentType();
        headers.setContentType(parseMediaType(contentType));
        if (StringUtils.hasText(objectStream.eTag())) {
            headers.setETag(objectStream.eTag());
        }

        HttpStatus status = HttpStatus.OK;
        if (StringUtils.hasText(objectStream.contentRange())) {
            status = HttpStatus.PARTIAL_CONTENT;
            headers.set(HttpHeaders.CONTENT_RANGE, objectStream.contentRange());
        }
        if (objectStream.contentLength() >= 0) {
            headers.setContentLength(objectStream.contentLength());
        } else if (normalizedRange == null
                && asset.getSizeBytes() != null
                && asset.getSizeBytes() >= 0) {
            headers.setContentLength(asset.getSizeBytes());
        }

        if (headOnly) {
            try {
                objectStream.close();
            } catch (Exception ex) {
                log.debug(
                        "Failed to close HEAD training asset {} stream: {}",
                        assetId,
                        ex.getMessage());
            }
            return new ResponseEntity<>(out -> {}, headers, status);
        }

        StreamingResponseBody body =
                outputStream -> {
                    try (ObjectStream stream = objectStream;
                            InputStream in = stream.body()) {
                        byte[] buffer = new byte[STREAM_BUFFER_SIZE];
                        int read;
                        while ((read = in.read(buffer)) != -1) {
                            outputStream.write(buffer, 0, read);
                        }
                        outputStream.flush();
                    } catch (IOException clientAbort) {
                        // Browser pdf.js / video players commonly close initial probe streams early
                        // once headers are read to switch to HTTP Range requests.
                        log.debug(
                                "Client closed training asset {} stream early: {}",
                                assetId,
                                clientAbort.getMessage());
                    }
                };

        return new ResponseEntity<>(body, headers, status);
    }

    private static MediaType parseMediaType(String raw) {
        if (StringUtils.hasText(raw)) {
            try {
                return MediaType.parseMediaType(raw);
            } catch (Exception ex) {
                log.debug(
                        "Invalid training media type '{}', defaulting to octet-stream: {}",
                        raw,
                        ex.getMessage());
            }
        }
        return MediaType.APPLICATION_OCTET_STREAM;
    }

    /**
     * @param sign whether to sign the media URLs; false leaves every asset url null (position-only saves, whose
     *     caller only reads the learner state back)
     */
    private TrainingLessonDetailResponse lessonDetail(
            TrainingLesson lesson, TrainingLessonProgress progress, boolean sign) {
        Function<TrainingAsset, String> url = sign ? mediaUrls::signedGet : a -> null;
        TrainingDocument doc = lesson.getDocument();
        List<TrainingLesson> ordered =
                lessons.findByDocumentIdAndActiveTrueOrderBySortOrderAscIdAsc(doc.getId());
        Long prev = null;
        Long next = null;
        for (int i = 0; i < ordered.size(); i++) {
            if (ordered.get(i).getId().equals(lesson.getId())) {
                if (i > 0) prev = ordered.get(i - 1).getId();
                if (i + 1 < ordered.size()) next = ordered.get(i + 1).getId();
                break;
            }
        }

        TrainingLessonDetailResponse.Video video = null;
        TrainingLessonDetailResponse.Document document = null;
        List<TrainingLessonDetailResponse.Slide> slides = List.of();
        List<TrainingLessonResource> storedResources =
                lesson.getResources() == null ? List.of() : lesson.getResources();
        List<TrainingLessonSlide> stored =
                lesson.getType() == TrainingLessonType.SLIDES && lesson.getSlides() != null
                        ? lesson.getSlides()
                        : List.of();
        List<Long> assetIds = new ArrayList<>();
        stored.forEach(s -> assetIds.add(s.getAssetId()));
        storedResources.forEach(r -> assetIds.add(r.getAssetId()));
        if (lesson.getType() == TrainingLessonType.DOCUMENT && lesson.getDocumentAssetId() != null)
            assetIds.add(lesson.getDocumentAssetId());
        Map<Long, TrainingAsset> byId = loadAssets(assetIds);

        if (lesson.getType() == TrainingLessonType.VIDEO) video = video(lesson, url);
        if (lesson.getType() == TrainingLessonType.DOCUMENT) document = document(lesson, byId, url);
        if (lesson.getType() == TrainingLessonType.SLIDES) {
            slides =
                    stored.stream()
                            .map(
                                    s ->
                                            new TrainingLessonDetailResponse.Slide(
                                                    url.apply(byId.get(s.getAssetId())),
                                                    s.getCaption()))
                            .toList();
        }

        return TrainingLessonDetailResponse.builder()
                .id(lesson.getId())
                .courseCode(doc.getCode())
                .courseSlug(doc.getSlug())
                .title(lesson.getTitle())
                .type(lesson.getType().name())
                .durationMinutes(lesson.getDurationMinutes())
                .video(video)
                .slides(slides)
                .document(document)
                .resources(
                        storedResources.stream()
                                .filter(r -> byId.containsKey(r.getAssetId()))
                                .map(
                                        r -> {
                                            TrainingAsset a = byId.get(r.getAssetId());
                                            return new TrainingLessonDetailResponse.Resource(
                                                    r.getTitle(),
                                                    url.apply(a),
                                                    a.getContentType(),
                                                    a.getSizeBytes());
                                        })
                                .toList())
                .bodyMarkdown(lesson.getBodyMarkdown())
                .completed(isCompleted(progress))
                .positionSeconds(
                        progress == null || progress.getPositionSeconds() == null
                                ? 0
                                : progress.getPositionSeconds())
                .prevLessonId(prev)
                .nextLessonId(next)
                .build();
    }

    /**
     * FILE for an uploaded PDF (null when the asset is gone), EMBED with the /preview URL for a Google link (null
     * when the stored link no longer parses).
     */
    private TrainingLessonDetailResponse.Document document(
            TrainingLesson lesson,
            Map<Long, TrainingAsset> byId,
            Function<TrainingAsset, String> url) {
        if (lesson.getDocumentAssetId() != null) {
            TrainingAsset pdf = byId.get(lesson.getDocumentAssetId());
            return pdf == null
                    ? null
                    : TrainingLessonDetailResponse.Document.file(
                            url.apply(pdf), pdf.getFileName(), pdf.getSizeBytes());
        }
        if (StringUtils.hasText(lesson.getDocumentUrl())) {
            try {
                return TrainingLessonDetailResponse.Document.embed(
                        TrainingDocumentUrls.toPreviewUrl(lesson.getDocumentUrl()),
                        TrainingDocumentUrls.PROVIDER_GOOGLE);
            } catch (SystemException invalid) {
                return null;
            }
        }
        return null;
    }

    private TrainingLessonDetailResponse.Video video(
            TrainingLesson lesson, Function<TrainingAsset, String> url) {
        if (lesson.getVideoAssetId() != null) {
            TrainingAsset asset = assets.findById(lesson.getVideoAssetId()).orElse(null);
            return TrainingLessonDetailResponse.Video.file(
                    url.apply(asset), asset == null ? null : asset.getContentType());
        }
        if (StringUtils.hasText(lesson.getVideoUrl())) {
            try {
                return TrainingLessonDetailResponse.Video.external(
                        TrainingVideoUrls.toEmbedUrl(lesson.getVideoUrl()));
            } catch (SystemException unsupported) {
                return null;
            }
        }
        return null;
    }

    private TrainingCourseState loadState(TrainingDocument doc, AppUser user) {
        UserTrainingProgress record =
                user == null
                        ? null
                        : courseProgress
                                .findByUserIdAndDocumentId(user.getId(), doc.getId())
                                .orElse(null);
        return loadState(doc, user, record);
    }

    private TrainingCourseState loadState(
            TrainingDocument doc, AppUser user, UserTrainingProgress record) {
        List<TrainingLesson> courseLessons =
                lessons.findByDocumentIdAndActiveTrueOrderBySortOrderAscIdAsc(doc.getId());
        Map<Long, TrainingLessonProgress> progress =
                loadLessonProgress(
                        user, courseLessons.stream().map(TrainingLesson::getId).toList());
        return new TrainingCourseState(doc, courseLessons, progress, record);
    }

    /** Resource count per lesson from one grouped query (the resources themselves are not loaded). */
    private Map<Long, Integer> resourceCounts(Collection<Long> lessonIds) {
        if (lessonIds.isEmpty()) return Collections.emptyMap();
        Map<Long, Integer> counts = new HashMap<>();
        List<IdCountRow> rows = lessons.countResources(lessonIds);
        if (rows != null)
            for (IdCountRow row : rows)
                if (row != null && row.id() != null && row.count() != null)
                    counts.put(row.id(), row.count().intValue());
        return counts;
    }

    private TrainingCourseSummaryResponse summary(TrainingCourseState state, String coverUrl) {
        TrainingDocument doc = state.doc();
        int lessonCount = state.lessons().size();
        int completed = state.completedLessons();
        String recordStatus = state.record() == null ? null : state.record().getStatus();
        return TrainingCourseSummaryResponse.builder()
                .id(doc.getId())
                .code(doc.getCode())
                .slug(doc.getSlug())
                .title(doc.getTitle())
                .summary(doc.getSummary())
                .category(doc.getCategory())
                .level(doc.getLevel())
                .targetPortal(doc.getTargetPortal())
                .isMandatory(doc.getIsMandatory())
                .estimatedMinutes(doc.getEstimatedMinutes())
                .coverUrl(coverUrl)
                .lessonCount(lessonCount)
                .videoCount(
                        (int)
                                state.lessons().stream()
                                        .filter(l -> l.getType() == TrainingLessonType.VIDEO)
                                        .count())
                .documentCount(
                        (int)
                                state.lessons().stream()
                                        .filter(l -> l.getType() == TrainingLessonType.DOCUMENT)
                                        .count())
                .completedLessons(completed)
                .progressPercent(
                        TrainingCourseProgress.percent(completed, lessonCount, recordStatus))
                .status(TrainingCourseProgress.status(recordStatus, state.anyActivity()))
                .build();
    }

    private String coverUrl(TrainingDocument doc) {
        if (doc.getCoverAssetId() == null) return null;
        return mediaUrls.signedGet(assets.findById(doc.getCoverAssetId()).orElse(null));
    }

    private Map<Long, TrainingLessonProgress> loadLessonProgress(
            AppUser user, Collection<Long> lessonIds) {
        if (user == null || lessonIds.isEmpty()) return Collections.emptyMap();
        return lessonProgress.findByUserIdAndLessonIdIn(user.getId(), lessonIds).stream()
                .collect(
                        Collectors.toMap(
                                p -> p.getLesson().getId(), Function.identity(), (a, b) -> a));
    }

    private Map<Long, TrainingAsset> loadAssets(Collection<Long> ids) {
        if (ids.isEmpty()) return Collections.emptyMap();
        Map<Long, TrainingAsset> map = new HashMap<>();
        for (TrainingAsset asset : assets.findAllById(new HashSet<>(ids)))
            map.put(asset.getId(), asset);
        return map;
    }

    private TrainingLesson readableLesson(Long lessonId, AppUser user, boolean canManage) {
        TrainingLesson lesson =
                lessons.findById(lessonId).orElseThrow(TrainingCourseServiceImpl::lessonNotFound);
        TrainingDocument doc = lesson.getDocument();
        boolean manager = canManage || isAdmin(user);
        if (doc == null || !readable(doc, user, manager)) throw lessonNotFound();
        if (!Boolean.TRUE.equals(lesson.getActive()) && !manager) throw lessonNotFound();
        return lesson;
    }

    boolean canManage(AppUser user, Authentication auth) {
        if (isAdmin(user)) return true;
        if (auth == null || permissionService == null) return false;
        return permissionService.has(auth, "USER_PERMISSION_MANAGE")
                || permissionService.has(auth, "USER_MANAGE");
    }

    /** Same rule as the document endpoints: admins and authorized managers see drafts; everyone else needs an active course. */
    public static boolean readable(TrainingDocument doc, AppUser user) {
        return readable(doc, user, false);
    }

    public static boolean readable(TrainingDocument doc, AppUser user, boolean canManage) {
        boolean manager = canManage || isAdmin(user);
        boolean visible = manager || Boolean.TRUE.equals(doc.getActive());
        return visible
                && TrainingServiceImpl.portalsFor(user, manager).contains(doc.getTargetPortal());
    }

    public static String sectionTitle(TrainingLesson lesson) {
        return StringUtils.hasText(lesson.getSectionTitle())
                ? lesson.getSectionTitle().trim()
                : DEFAULT_SECTION;
    }

    private static boolean isAdmin(AppUser user) {
        return user != null && user.getRole() == UserRole.ROLE_ADMIN;
    }

    private static boolean isCompleted(TrainingLessonProgress progress) {
        return TrainingCourseState.completed(progress);
    }

    private static String normalizePortal(String portal) {
        if (!StringUtils.hasText(portal)) return "CUSTOMER";
        String candidate = portal.trim().toUpperCase(Locale.ROOT);
        return VALID_PORTALS.contains(candidate) ? candidate : "CUSTOMER";
    }

    private <T> List<T> parseList(String json, TypeReference<List<T>> type) {
        if (!StringUtils.hasText(json)) return List.of();
        try {
            List<T> list = objectMapper.readValue(json, type);
            return list == null ? List.of() : list;
        } catch (JsonProcessingException ex) {
            log.warn(
                    "Unreadable training JSON column, treating as empty: {}",
                    ex.getOriginalMessage());
            return List.of();
        }
    }

    private AppUser resolveUser(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) return null;
        String username = authentication.getName();
        if (!StringUtils.hasText(username)) return null;
        return users.findByUsername(username).or(() -> users.findByEmail(username)).orElse(null);
    }

    private AppUser resolveUserRequired(Authentication authentication) {
        String username = AuthCookieHelper.requireAuthenticatedUsername(authentication);
        return users.findByUsername(username)
                .or(() -> users.findByEmail(username))
                .orElseThrow(() -> SystemException.notFound("Authenticated user not found"));
    }

    public static SystemException courseNotFound() {
        return SystemException.notFound("Không tìm thấy khóa học.", "TRAINING_COURSE_NOT_FOUND");
    }

    public static SystemException lessonNotFound() {
        return SystemException.notFound("Không tìm thấy bài học.", "TRAINING_LESSON_NOT_FOUND");
    }
}
