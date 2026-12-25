package com.uav.platform.service.impl;

import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IProviderDocumentDao;
import com.uav.platform.dao.IProviderPilotDao;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.ProviderDocument;
import com.uav.platform.entity.ProviderPilot;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.enums.NotificationType;

import lombok.RequiredArgsConstructor;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/**
 * Daily reminders: pilot licences and partner papers about to expire, and flights still missing a
 * verified permit. Reminders go out on fixed days before the date, so nothing has to be stored to
 * avoid repeats; a day the server is down at that hour is skipped.
 */
@Component
@RequiredArgsConstructor
public class CredentialReminderServiceImpl {

    static final int PERMIT_FILING_DAYS = 7;
    private static final Set<Long> EXPIRY_DAYS = Set.of(30L, 14L, 7L, 3L, 1L, 0L);
    private static final Set<Long> PERMIT_DAYS = Set.of(14L, 10L, 8L, 7L, 5L, 3L, 1L);
    private static final int MAX_LINES = 8;

    private final IProviderPilotDao pilots;
    private final IProviderDocumentDao documents;
    private final IMissionDao missions;
    private final NotificationEventOperations notifications;

    @Value("${app.marketplace.credential-reminder-enabled:true}")
    boolean workerEnabled = true;

    @Scheduled(cron = "${app.marketplace.credential-reminder-cron:0 0 8 * * *}")
    @Transactional(readOnly = true)
    public void sendDailyReminders() {
        if (workerEnabled) remind(LocalDate.now());
    }

    void remind(LocalDate today) {
        remindExpiries(today);
        remindPermits(today);
    }

    /** On the fixed days before expiry, then weekly for four weeks after it. */
    static boolean isExpiryReminderDay(long daysLeft) {
        return EXPIRY_DAYS.contains(daysLeft)
                || (daysLeft < 0 && daysLeft >= -28 && daysLeft % 7 == 0);
    }

    private void remindExpiries(LocalDate today) {
        LocalDate from = today.minusDays(28);
        LocalDate until = today.plusDays(30);
        Map<Long, List<String>> linesByProvider = new TreeMap<>();
        Map<Long, AppUser> owners = new TreeMap<>();
        for (ProviderPilot pilot : pilots.findWithLicenseExpiringBetween(from, until)) {
            collect(
                    linesByProvider,
                    owners,
                    pilot.getProvider(),
                    "Giấy phép phi công " + pilot.getFullName(),
                    pilot.getLicenseExpiresOn(),
                    today);
        }
        for (ProviderDocument doc : documents.findApprovedExpiringBetween(from, until)) {
            collect(
                    linesByProvider,
                    owners,
                    doc.getProvider(),
                    MarketplaceProviderOperations.documentLabels(
                                    List.of(doc.getDocumentType().name()))
                            + " \""
                            + doc.getTitle()
                            + "\"",
                    doc.getExpiresOn(),
                    today);
        }
        linesByProvider.forEach(
                (providerId, lines) -> {
                    String shown =
                            String.join("; ", lines.subList(0, Math.min(MAX_LINES, lines.size())));
                    String more =
                            lines.size() > MAX_LINES
                                    ? "; và " + (lines.size() - MAX_LINES) + " mục khác"
                                    : "";
                    String content =
                            shown + more + ". Hãy cập nhật để không bị gián đoạn nhận chuyến bay.";
                    notifications.notifyUser(
                            owners.get(providerId).getId(),
                            "Giấy tờ đội bay sắp hoặc đã hết hạn",
                            content.length() > 1000 ? content.substring(0, 1000) : content,
                            NotificationType.SYSTEM,
                            "PROVIDER",
                            providerId);
                });
    }

    private static void collect(
            Map<Long, List<String>> linesByProvider,
            Map<Long, AppUser> owners,
            ProviderProfile provider,
            String subject,
            LocalDate expiresOn,
            LocalDate today) {
        long daysLeft = ChronoUnit.DAYS.between(today, expiresOn);
        if (provider == null || provider.getUser() == null || !isExpiryReminderDay(daysLeft)) {
            return;
        }
        String date = FlightCredentialOperations.DATE.format(expiresOn);
        owners.put(provider.getId(), provider.getUser());
        linesByProvider
                .computeIfAbsent(provider.getId(), id -> new ArrayList<>())
                .add(
                        subject
                                + (daysLeft < 0
                                        ? " đã hết hạn ngày " + date
                                        : daysLeft == 0
                                                ? " hết hạn hôm nay"
                                                : " còn " + daysLeft + " ngày (" + date + ")"));
    }

    private void remindPermits(LocalDate today) {
        for (Mission mission :
                missions.findAwaitingPermitStartingBetween(
                        today.atStartOfDay(), today.plusDays(15).atStartOfDay())) {
            LocalDate flightDate = mission.getStartTime().toLocalDate();
            long daysLeft = ChronoUnit.DAYS.between(today, flightDate);
            if (!PERMIT_DAYS.contains(daysLeft)) continue;
            // The flying organisation files the permit; the customer only until a partner is set.
            AppUser recipient =
                    mission.getProvider() != null && mission.getProvider().getUser() != null
                            ? mission.getProvider().getUser()
                            : mission.getCustomer();
            if (recipient == null) continue;
            LocalDate deadline = flightDate.minusDays(PERMIT_FILING_DAYS);
            notifications.notifyUser(
                    recipient.getId(),
                    "Chuyến bay " + mission.getCode() + " chưa có giấy phép bay",
                    "Còn "
                            + daysLeft
                            + " ngày tới giờ bay. "
                            + (deadline.isBefore(today)
                                    ? "Đã quá hạn nộp hồ sơ xin phép (trước ngày bay ít nhất 7 ngày). Hãy cập nhật giấy phép đã có hoặc dời lịch bay."
                                    : "Hồ sơ xin phép phải nộp chậm nhất ngày "
                                            + FlightCredentialOperations.DATE.format(deadline)
                                            + ", rồi cập nhật giấy phép vào nhiệm vụ."),
                    NotificationType.MISSION_STATUS_CHANGED,
                    "PERMIT",
                    mission.getId());
        }
    }
}
