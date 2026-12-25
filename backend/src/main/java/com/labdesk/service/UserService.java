package com.labdesk.service;

import com.labdesk.common.BusinessException;
import com.labdesk.domain.Role;
import com.labdesk.domain.User;
import com.labdesk.dto.Dtos.UserCreateRequest;
import com.labdesk.dto.Dtos.UserUpdateRequest;
import com.labdesk.dto.Dtos.UserView;
import com.labdesk.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Service
public class UserService {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder, AuditService auditService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public User current(String username) {
        return userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> BusinessException.notFound("USER_NOT_FOUND", "当前账号不存在"));
    }

    @Transactional(readOnly = true)
    public UserView currentView(String username) {
        return toView(current(username));
    }

    @Transactional(readOnly = true)
    public List<UserView> list() {
        return userRepository.findAllByOrderByCreatedAtDesc().stream().map(UserService::toView).toList();
    }

    @Transactional
    public UserView create(UserCreateRequest request, String actor) {
        String username = request.username().trim();
        if (userRepository.existsByUsernameIgnoreCase(username)) {
            throw BusinessException.conflict("USERNAME_EXISTS", "该用户名已存在");
        }
        User user = new User();
        user.setUsername(username);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setDisplayName(request.displayName().trim());
        user.setEmail(clean(request.email()));
        user.setDepartment(clean(request.department()));
        user.setRoles(request.roles());
        user.setEnabled(true);
        userRepository.save(user);
        auditService.record(actor, "CREATE_USER", "USER", user.getId(), "创建账号 " + username);
        return toView(user);
    }

    @Transactional
    public UserView update(Long id, UserUpdateRequest request, String actor) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("USER_NOT_FOUND", "用户不存在"));
        boolean self = user.getUsername().equalsIgnoreCase(actor);
        if (self && !request.enabled()) {
            throw BusinessException.badRequest("SELF_LOCK", "不能停用当前登录账号");
        }
        Set<Role> newRoles = request.roles() == null ? Set.of() : new LinkedHashSet<>(request.roles());
        if (self && !newRoles.contains(Role.SYSTEM_ADMIN)) {
            throw BusinessException.badRequest("SELF_ROLE_CHANGE", "不能移除当前登录账号的系统管理员角色");
        }
        user.setDisplayName(request.displayName().trim());
        user.setEmail(clean(request.email()));
        user.setDepartment(clean(request.department()));
        user.setRoles(newRoles);
        user.setEnabled(request.enabled());
        if (request.newPassword() != null && !request.newPassword().isBlank()) {
            user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        }
        auditService.record(actor, "UPDATE_USER", "USER", user.getId(), "更新账号 " + user.getUsername());
        return toView(user);
    }

    public static UserView toView(User user) {
        Set<Role> roles = new java.util.TreeSet<>(Comparator.comparing(Enum::name));
        roles.addAll(user.getRoles());
        return new UserView(
                user.getId(),
                user.getUsername(),
                user.getDisplayName(),
                user.getEmail(),
                user.getDepartment(),
                user.isEnabled(),
                roles,
                user.getCreatedAt()
        );
    }

    private static String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
