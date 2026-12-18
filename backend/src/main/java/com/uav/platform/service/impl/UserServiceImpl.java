package com.uav.platform.service.impl;

import com.uav.platform.common.constant.CoreConstants;
import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.base.HibernateSpecification;
import com.uav.platform.dto.request.RoleUpdateRequest;
import com.uav.platform.dto.request.UserQueryRequest;
import com.uav.platform.dto.response.UserResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.UserRole;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.UserMapper;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.SessionTerminationService;
import com.uav.platform.service.UserService;
import com.uav.platform.specification.UserSpecifications;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Service
@Transactional(readOnly = true)
public class UserServiceImpl implements UserService {

    private static final Set<String> ALLOWED_SORT_FIELDS =
            Set.of(
                    "id",
                    "username",
                    "email",
                    "fullName",
                    "phoneNumber",
                    "role",
                    "status",
                    "createdAt",
                    "updatedAt");

    private final IUserDao userDao;
    private final AuditLogService auditLogService;
    private final com.uav.platform.security.AccessRecoveryGuard recovery;
    private final UserMapper userMapper;
    private ObjectProvider<PermissionService> permissions;
    private SessionTerminationService sessionTermination;

    @Autowired(required = false)
    private NotificationBroadcastOperations notificationBroadcast;

    public UserServiceImpl(IUserDao userDao) {
        this(userDao, null);
    }

    public UserServiceImpl(
            IUserDao userDao,
            @org.springframework.beans.factory.annotation.Autowired(required = false)
                    AuditLogService auditLogService) {
        this(userDao, auditLogService, null);
    }

    public UserServiceImpl(
            IUserDao userDao,
            AuditLogService auditLogService,
            com.uav.platform.security.AccessRecoveryGuard recovery) {
        this(
                userDao,
                auditLogService,
                recovery,
                org.mapstruct.factory.Mappers.getMapper(UserMapper.class));
    }

    @org.springframework.beans.factory.annotation.Autowired
    public UserServiceImpl(
            IUserDao userDao,
            AuditLogService auditLogService,
            com.uav.platform.security.AccessRecoveryGuard recovery,
            UserMapper userMapper) {
        this.recovery = recovery;
        this.userDao = userDao;
        this.auditLogService = auditLogService;
        this.userMapper = userMapper;
    }

    @Autowired
    public void setPermissions(ObjectProvider<PermissionService> permissions) {
        this.permissions = permissions;
    }

    @Autowired(required = false)
    public void setSessionTermination(SessionTerminationService sessionTermination) {
        this.sessionTermination = sessionTermination;
    }

    private void requireAdministrator(String actor, String message) {
        AdminPrivilegeOperations.requireAdministrator(
                actor, userDao, permissions != null ? permissions.getIfAvailable() : null, message);
    }

    @Override
    public PageResponse<UserResponse> getUsers(UserQueryRequest request) {
        int page = request.page();
        int size = request.size();
        String sortBy = request.sortBy();
        String direction = request.direction();
        String keyword = request.keyword();
        UserRole role = request.role();
        // Sanitize page and size parameters
        int pageIndex = Math.max(page, 0);
        int pageSize = Math.min(Math.max(size, 1), 100);

        // Sanitize sort field (whitelist validation)
        String safeSortBy =
                (sortBy != null && ALLOWED_SORT_FIELDS.contains(sortBy)) ? sortBy : "createdAt";
        Sort.Direction sortDirection =
                "asc".equalsIgnoreCase(direction) ? Sort.Direction.ASC : Sort.Direction.DESC;

        Pageable pageable = PageRequest.of(pageIndex, pageSize, Sort.by(sortDirection, safeSortBy));

        HibernateSpecification<AppUser> spec =
                HibernateSpecification.where(UserSpecifications.hasKeyword(keyword))
                        .and(UserSpecifications.hasRole(role))
                        .and(UserSpecifications.hasStatus(request.status()));
        Page<AppUser> userPage = userDao.findAll(spec, pageable);

        return PageResponse.from(userPage, userMapper::toResponse);
    }

    @Override
    public UserResponse getUserById(Long id) {
        if (id == null) {
            throw SystemException.badRequest("User ID must not be null");
        }

        AppUser user =
                userDao.findById(id)
                        .orElseThrow(() -> SystemException.notFound(CoreConstants.USER_NOT_FOUND));

        return userMapper.toResponse(user);
    }

    @Override
    @Transactional
    public void lockUser(Long id, String actor) {
        long before = recovery == null ? 0 : recovery.begin();
        AppUser user =
                userDao.findById(id)
                        .orElseThrow(() -> SystemException.notFound(CoreConstants.USER_NOT_FOUND));
        if (AdminPrivilegeOperations.isAdmin(user))
            requireAdministrator(
                    actor, "Chỉ quản trị viên hệ thống mới được khóa tài khoản quản trị.");
        UserAccountServiceImpl.lockAccount(user);
        userDao.save(user);
        // A lock ends every session now, so nothing issued before it works again after unlock.
        if (sessionTermination != null) sessionTermination.terminateAll(user, actor);
        if (recovery != null) recovery.finish(before);
        record(actor, AuditAction.STATUS_CHANGE, id, "LOCKED");
        if (notificationBroadcast != null) {
            notificationBroadcast.notifyAdmins(
                    actor,
                    "Đã khóa tài khoản " + user.getUsername(),
                    "Quản trị viên "
                            + (actor != null ? actor : "SYSTEM")
                            + " vừa khóa tài khoản người dùng #"
                            + id
                            + ".",
                    NotificationType.SYSTEM,
                    "USER",
                    id);
        }
    }

    @Override
    @Transactional
    public void unlockUser(Long id, String actor) {
        AppUser user =
                userDao.findById(id)
                        .orElseThrow(() -> SystemException.notFound(CoreConstants.USER_NOT_FOUND));
        if (AdminPrivilegeOperations.isAdmin(user))
            requireAdministrator(
                    actor, "Chỉ quản trị viên hệ thống mới được mở khóa tài khoản quản trị.");
        UserAccountServiceImpl.unlockAccount(user);
        userDao.save(user);
        record(actor, AuditAction.STATUS_CHANGE, id, "UNLOCKED");
        if (notificationBroadcast != null) {
            notificationBroadcast.notifyUser(
                    user.getId(),
                    "Tài khoản đã được mở khóa",
                    "Tài khoản của bạn đã được quản trị viên mở khóa và có thể đăng nhập trở lại.",
                    NotificationType.SYSTEM,
                    "USER",
                    user.getId());
        }
    }

    @Override
    @Transactional
    public UserResponse updateRole(Long id, RoleUpdateRequest request, String actor) {
        long before = recovery == null ? 0 : recovery.begin();
        AppUser user =
                userDao.findById(id)
                        .orElseThrow(() -> SystemException.notFound(CoreConstants.USER_NOT_FOUND));
        UserRole previous = user.getRole();
        // Granting or removing administrator power, or changing one's own role, is an
        // administrator's decision; USER_MANAGE alone covers ordinary roles of other accounts.
        if (request.role() == UserRole.ROLE_ADMIN
                || previous == UserRole.ROLE_ADMIN
                || (actor != null && actor.equals(user.getUsername())))
            requireAdministrator(
                    actor,
                    "Chỉ quản trị viên hệ thống mới được cấp hoặc thu hồi quyền quản trị, hoặc đổi vai trò của chính mình.");
        UserAccountServiceImpl.setRole(user, request.role());
        userDao.save(user);
        if (recovery != null) recovery.finish(before);
        record(actor, AuditAction.UPDATE, id, "ROLE:" + previous + "->" + request.role());
        if (notificationBroadcast != null && previous != request.role()) {
            notificationBroadcast.notifyUser(
                    user.getId(),
                    "Quyền tài khoản đã được cập nhật",
                    "Vai trò tài khoản của bạn đã thay đổi từ "
                            + previous
                            + " sang "
                            + request.role()
                            + ".",
                    NotificationType.SYSTEM,
                    "USER",
                    user.getId());
        }
        return userMapper.toResponse(user);
    }

    private void record(String actor, AuditAction action, Long id, String details) {
        if (auditLogService != null)
            auditLogService.record(null, actor, action, "USER", id.toString(), details);
    }
}
