package com.uav.platform.service.impl;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.common.util.Pageables;
import com.uav.platform.dao.ISupportMessageDao;
import com.uav.platform.dao.ISupportQuickReplyDao;
import com.uav.platform.dao.ISupportThreadDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.PublicSupportCreateRequest;
import com.uav.platform.dto.request.PublicSupportMessageRequest;
import com.uav.platform.dto.request.SupportAdminReplyRequest;
import com.uav.platform.dto.request.SupportQuickReplyUpsertRequest;
import com.uav.platform.dto.request.SupportStatusUpdateRequest;
import com.uav.platform.dto.response.PublicSupportThreadSessionResponse;
import com.uav.platform.dto.response.SupportAdminSummaryResponse;
import com.uav.platform.dto.response.SupportQuickReplyResponse;
import com.uav.platform.dto.response.SupportThreadDetailResponse;
import com.uav.platform.dto.response.SupportThreadResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.SupportMessage;
import com.uav.platform.entity.SupportQuickReply;
import com.uav.platform.entity.SupportThread;
import com.uav.platform.enums.UserRole;
import com.uav.platform.service.NotificationService;
import com.uav.platform.service.SupportService;
import com.uav.platform.specification.SupportThreadSpecifications;
import com.uav.platform.transport.RealtimeEventBroadcaster;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Slf4j
@Service
public class SupportServiceImpl implements SupportService {

    private final ISupportThreadDao threadDao;
    private final ISupportMessageDao messageDao;
    private final ISupportQuickReplyDao quickReplyDao;
    private final IUserDao userDao;
    private final NotificationService notificationService;
    private final RealtimeEventBroadcaster realtimeBroadcaster;

    @Autowired(required = false)
    private NotificationBroadcastOperations notificationBroadcast;

    public SupportServiceImpl(
            ISupportThreadDao threadDao,
            ISupportMessageDao messageDao,
            ISupportQuickReplyDao quickReplyDao,
            IUserDao userDao,
            NotificationService notificationService) {
        this(threadDao, messageDao, quickReplyDao, userDao, notificationService, null);
    }

    @Autowired
    public SupportServiceImpl(
            ISupportThreadDao threadDao,
            ISupportMessageDao messageDao,
            ISupportQuickReplyDao quickReplyDao,
            IUserDao userDao,
            NotificationService notificationService,
            @Autowired(required = false) RealtimeEventBroadcaster realtimeBroadcaster) {
        this.threadDao = threadDao;
        this.messageDao = messageDao;
        this.quickReplyDao = quickReplyDao;
        this.userDao = userDao;
        this.notificationService = notificationService;
        this.realtimeBroadcaster = realtimeBroadcaster;
    }

    @Override
    @Transactional
    public PublicSupportThreadSessionResponse createPublicThread(
            PublicSupportCreateRequest request) {
        LocalDateTime now = LocalDateTime.now();
        String content = request.message().trim();
        SupportThread thread =
                threadDao.save(
                        SupportOperations.newThread(
                                SupportTokenOperations.nextUniqueCode(
                                        now.toLocalDate(), threadDao::existsByCode),
                                SupportTokenOperations.nextUniqueVisitorToken(
                                        threadDao::existsByVisitorToken),
                                request,
                                now));
        LocalDateTime deliveredAt =
                realtimeBroadcaster != null && realtimeBroadcaster.hasActiveAdminSupportSubscriber()
                        ? now
                        : null;
        SupportMessage firstMessage =
                messageDao.save(
                        SupportOperations.createMessage(
                                thread.getId(),
                                SupportOperations.ROLE_VISITOR,
                                thread.getFullName(),
                                content,
                                now,
                                deliveredAt));
        notifyAdminsSafely(
                thread,
                "Yêu cầu hỗ trợ mới [" + thread.getCode() + "]",
                thread.getFullName()
                        + " ("
                        + thread.getContactInfo()
                        + "): "
                        + SupportOperations.preview(content, 160));
        PublicSupportThreadSessionResponse session =
                SupportOperations.toPublicSessionResponse(thread, List.of(firstMessage));
        publishThreadSnapshot(thread, List.of(firstMessage));
        return session;
    }

    @Override
    @Transactional
    public PublicSupportThreadSessionResponse getPublicThread(
            String visitorToken, boolean markRead) {
        SupportThread thread = findByVisitorTokenOrThrow(visitorToken);
        LocalDateTime now = LocalDateTime.now();
        boolean clearedUnread = false;
        if (markRead && thread.getUnreadForVisitor() > 0) {
            thread.setUnreadForVisitor(0);
            thread = threadDao.save(thread);
            clearedUnread = true;
        }
        List<SupportMessage> messages =
                messageDao.findByThreadIdOrderByCreatedAtAscIdAsc(thread.getId());
        List<SupportMessage> changed =
                markRead
                        ? SupportOperations.stampRead(
                                messages, SupportOperations.ROLE_ADMIN, thread.getFullName(), now)
                        : SupportOperations.stampDelivered(
                                messages, SupportOperations.ROLE_ADMIN, now);
        if (!changed.isEmpty()) {
            messageDao.saveAll(changed);
        }
        PublicSupportThreadSessionResponse session =
                SupportOperations.toPublicSessionResponse(thread, messages);
        if (clearedUnread || !changed.isEmpty()) {
            publishThreadSnapshot(thread, messages);
        }
        return session;
    }

    @Override
    @Transactional
    public PublicSupportThreadSessionResponse postPublicMessage(
            String visitorToken, PublicSupportMessageRequest request) {
        SupportThread thread = findByVisitorTokenOrThrow(visitorToken);
        LocalDateTime now = LocalDateTime.now();
        String content = request.content().trim();
        List<SupportMessage> existing =
                messageDao.findByThreadIdOrderByCreatedAtAscIdAsc(thread.getId());
        List<SupportMessage> readByVisitor =
                SupportOperations.stampRead(
                        existing, SupportOperations.ROLE_ADMIN, thread.getFullName(), now);
        if (!readByVisitor.isEmpty()) {
            messageDao.saveAll(readByVisitor);
        }
        LocalDateTime deliveredAt =
                realtimeBroadcaster != null && realtimeBroadcaster.hasActiveAdminSupportSubscriber()
                        ? now
                        : null;
        messageDao.save(
                SupportOperations.createMessage(
                        thread.getId(),
                        SupportOperations.ROLE_VISITOR,
                        thread.getFullName(),
                        content,
                        now,
                        deliveredAt));
        thread.setUnreadForVisitor(0);
        SupportOperations.applyVisitorMessage(thread, content, now);
        thread = threadDao.save(thread);
        notifyAdminsSafely(
                thread,
                "Tin nhắn mới từ khách [" + thread.getCode() + "]",
                thread.getFullName() + ": " + SupportOperations.preview(content, 160));
        List<SupportMessage> messages =
                messageDao.findByThreadIdOrderByCreatedAtAscIdAsc(thread.getId());
        publishThreadSnapshot(thread, messages);
        return SupportOperations.toPublicSessionResponse(thread, messages);
    }

    @Override
    @Transactional(readOnly = true)
    public SupportAdminSummaryResponse getAdminSummary() {
        return new SupportAdminSummaryResponse(
                threadDao.count(),
                threadDao.countByStatus(SupportOperations.STATUS_OPEN),
                threadDao.countByStatus(SupportOperations.STATUS_IN_PROGRESS),
                threadDao.countByStatus(SupportOperations.STATUS_RESOLVED),
                threadDao.countByUnreadForAdminGreaterThan(0),
                threadDao.sumUnreadForAdmin());
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<SupportThreadResponse> listAdminThreads(
            String status, String topic, Boolean unreadOnly, String q, int page, int size) {
        var spec =
                SupportThreadSpecifications.withStatus(status)
                        .and(SupportThreadSpecifications.withTopic(topic))
                        .and(SupportThreadSpecifications.unreadOnly(unreadOnly))
                        .and(SupportThreadSpecifications.matching(q));
        Page<SupportThread> result =
                threadDao.findAll(spec, Pageables.desc(page, size, "updatedAt"));
        Map<Long, Long> counts =
                result.isEmpty()
                        ? Map.of()
                        : SupportOperations.toCountMap(
                                messageDao.countGroupedByThreadIds(
                                        result.getContent().stream()
                                                .map(SupportThread::getId)
                                                .toList()));
        return PageResponse.from(
                result,
                t -> SupportOperations.toThreadResponse(t, counts.getOrDefault(t.getId(), 0L)));
    }

    @Override
    @Transactional
    public int acknowledgeAdminDelivered() {
        List<SupportMessage> undelivered =
                messageDao.findBySenderRoleAndDeliveredAtIsNull(SupportOperations.ROLE_VISITOR);
        if (undelivered.isEmpty()) {
            return 0;
        }
        LocalDateTime now = LocalDateTime.now();
        Set<Long> affectedThreadIds = new LinkedHashSet<>();
        for (SupportMessage message : undelivered) {
            message.setDeliveredAt(now);
            if (message.getThreadId() != null) {
                affectedThreadIds.add(message.getThreadId());
            }
        }
        messageDao.saveAll(undelivered);
        for (Long threadId : affectedThreadIds) {
            threadDao
                    .findById(threadId)
                    .ifPresent(
                            thread -> {
                                List<SupportMessage> messages =
                                        messageDao.findByThreadIdOrderByCreatedAtAscIdAsc(threadId);
                                publishThreadSnapshot(thread, messages);
                            });
        }
        return undelivered.size();
    }

    @Override
    @Transactional
    public SupportThreadDetailResponse getAdminThreadDetail(Long id, Authentication auth) {
        SupportThread thread = findByIdOrThrow(id);
        LocalDateTime now = LocalDateTime.now();
        boolean clearedAdminUnread = false;
        if (thread.getUnreadForAdmin() > 0) {
            thread.setUnreadForAdmin(0);
            thread = threadDao.save(thread);
            clearedAdminUnread = true;
        }
        String viewerName = resolveViewerAdminName(auth);
        List<SupportMessage> messages =
                messageDao.findByThreadIdOrderByCreatedAtAscIdAsc(thread.getId());
        List<SupportMessage> readMessages =
                SupportOperations.stampRead(
                        messages, SupportOperations.ROLE_VISITOR, viewerName, now);
        if (!readMessages.isEmpty()) {
            messageDao.saveAll(readMessages);
        }
        if (clearedAdminUnread || !readMessages.isEmpty()) {
            publishThreadSnapshot(thread, messages);
        }
        return new SupportThreadDetailResponse(
                SupportOperations.toThreadResponse(thread, messages.size()),
                messages.stream().map(SupportOperations::toMessageResponse).toList());
    }

    @Override
    @Transactional
    public SupportThreadDetailResponse replyAsAdmin(
            Long id, SupportAdminReplyRequest request, Authentication auth) {
        SupportThread thread = findByIdOrThrow(id);
        LocalDateTime now = LocalDateTime.now();
        String adminUsername =
                auth != null && auth.getName() != null && !auth.getName().isBlank()
                        ? auth.getName().trim()
                        : "admin";
        String adminDisplayName = resolveAdminDisplayName(adminUsername);
        String content = request.content().trim();
        List<SupportMessage> existing =
                messageDao.findByThreadIdOrderByCreatedAtAscIdAsc(thread.getId());
        List<SupportMessage> readVisitorMessages =
                SupportOperations.stampRead(
                        existing, SupportOperations.ROLE_VISITOR, adminDisplayName, now);
        if (!readVisitorMessages.isEmpty()) {
            messageDao.saveAll(readVisitorMessages);
        }
        LocalDateTime deliveredAt =
                realtimeBroadcaster != null
                                && realtimeBroadcaster.hasActiveVisitorSubscriber(
                                        thread.getVisitorToken())
                        ? now
                        : null;
        messageDao.save(
                SupportOperations.createMessage(
                        thread.getId(),
                        SupportOperations.ROLE_ADMIN,
                        adminDisplayName,
                        content,
                        now,
                        deliveredAt));
        SupportOperations.applyAdminReply(thread, adminUsername, content, request.status(), now);
        thread = threadDao.save(thread);
        List<SupportMessage> messages =
                messageDao.findByThreadIdOrderByCreatedAtAscIdAsc(thread.getId());
        publishThreadSnapshot(thread, messages);
        return new SupportThreadDetailResponse(
                SupportOperations.toThreadResponse(thread, messages.size()),
                messages.stream().map(SupportOperations::toMessageResponse).toList());
    }

    @Override
    @Transactional
    public SupportThreadResponse updateThreadStatus(Long id, SupportStatusUpdateRequest request) {
        SupportThread thread = findByIdOrThrow(id);
        thread.setStatus(SupportOperations.requireValidStatus(request.status()));
        thread.setUpdatedAt(LocalDateTime.now());
        thread = threadDao.save(thread);
        List<SupportMessage> messages =
                messageDao.findByThreadIdOrderByCreatedAtAscIdAsc(thread.getId());
        publishThreadSnapshot(thread, messages);
        return SupportOperations.toThreadResponse(thread, messages.size());
    }

    @Override
    @Transactional
    public void deleteThread(Long id) {
        SupportThread thread = findByIdOrThrow(id);
        String visitorToken = thread.getVisitorToken();
        messageDao.deleteByThreadId(thread.getId());
        threadDao.delete(thread);
        if (realtimeBroadcaster != null) {
            realtimeBroadcaster.publishSupportThreadDeleted(id, visitorToken, getAdminSummary());
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<SupportQuickReplyResponse> listQuickReplies() {
        return quickReplyDao.findAllByOrderBySortOrderAscIdAsc().stream()
                .map(SupportOperations::toQuickReplyResponse)
                .toList();
    }

    @Override
    @Transactional
    public SupportQuickReplyResponse createQuickReply(
            SupportQuickReplyUpsertRequest request, Authentication auth) {
        SupportQuickReply entity = new SupportQuickReply();
        SupportOperations.applyQuickReplyFields(entity, request);
        entity.setCreatedBy(
                auth != null && auth.getName() != null && !auth.getName().isBlank()
                        ? auth.getName().trim()
                        : null);
        entity.setCreatedAt(LocalDateTime.now());
        return SupportOperations.toQuickReplyResponse(quickReplyDao.save(entity));
    }

    @Override
    @Transactional
    public SupportQuickReplyResponse updateQuickReply(
            Long id, SupportQuickReplyUpsertRequest request) {
        SupportQuickReply entity = findQuickReplyOrThrow(id);
        SupportOperations.applyQuickReplyFields(entity, request);
        return SupportOperations.toQuickReplyResponse(quickReplyDao.save(entity));
    }

    @Override
    @Transactional
    public void deleteQuickReply(Long id) {
        quickReplyDao.delete(findQuickReplyOrThrow(id));
    }

    private void publishThreadSnapshot(SupportThread thread, List<SupportMessage> messages) {
        if (realtimeBroadcaster == null) {
            return;
        }
        PublicSupportThreadSessionResponse visitorSession =
                SupportOperations.toPublicSessionResponse(thread, messages);
        SupportThreadResponse adminThread =
                SupportOperations.toThreadResponse(thread, messages.size());
        realtimeBroadcaster.publishSupportThreadUpdated(
                thread.getVisitorToken(), visitorSession, adminThread, getAdminSummary());
    }

    private SupportThread findByVisitorTokenOrThrow(String visitorToken) {
        if (visitorToken == null || visitorToken.isBlank()) {
            throw SupportOperations.threadNotFound();
        }
        return threadDao
                .findByVisitorToken(visitorToken.trim())
                .orElseThrow(SupportOperations::threadNotFound);
    }

    private SupportThread findByIdOrThrow(Long id) {
        return threadDao.findById(id).orElseThrow(SupportOperations::threadNotFound);
    }

    private SupportQuickReply findQuickReplyOrThrow(Long id) {
        return quickReplyDao.findById(id).orElseThrow(SupportOperations::quickReplyNotFound);
    }

    private String resolveViewerAdminName(Authentication auth) {
        if (auth != null && auth.getName() != null && !auth.getName().isBlank()) {
            return resolveAdminDisplayName(auth.getName().trim());
        }
        return "Quản trị viên";
    }

    private String resolveAdminDisplayName(String adminUsername) {
        return userDao.findByUsername(adminUsername)
                .map(AppUser::getFullName)
                .filter(name -> !name.isBlank())
                .map(String::trim)
                .orElse(adminUsername);
    }

    private void notifyAdminsSafely(SupportThread thread, String title, String content) {
        if (notificationBroadcast != null) {
            notificationBroadcast.notifyAdmins(
                    null,
                    title,
                    content,
                    com.uav.platform.enums.NotificationType.SYSTEM,
                    "SUPPORT",
                    thread.getId());
            return;
        }
        try {
            SupportOperations.notifyActiveAdminsSafely(
                    userDao.findByRole(UserRole.ROLE_ADMIN),
                    notificationService,
                    thread,
                    title,
                    content);
        } catch (Exception ex) {
            log.warn(
                    "Failed to dispatch admin notifications for support thread {}: {}",
                    thread.getCode(),
                    ex.getMessage());
        }
    }
}
