package com.labdesk.service;

import com.labdesk.common.BusinessException;
import com.labdesk.domain.User;
import com.labdesk.dto.Dtos.LoginRequest;
import com.labdesk.dto.Dtos.LoginResponse;
import com.labdesk.repository.UserRepository;
import com.labdesk.security.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AuthService {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuditService auditService;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuditService auditService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.auditService = auditService;
    }

    @Transactional
    public LoginResponse login(LoginRequest request) {
        User user = userRepository.findByUsernameIgnoreCase(request.username().trim())
                .orElseThrow(AuthService::invalidCredentials);
        if (!user.isEnabled() || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw invalidCredentials();
        }
        List<String> roles = user.getRoles().stream().map(Enum::name).sorted().toList();
        JwtService.IssuedToken issued = jwtService.issue(user.getUsername(), roles);
        auditService.record(user.getUsername(), "LOGIN", "USER", user.getId(), "用户登录系统");
        return new LoginResponse(issued.token(), issued.expiresAt(), UserService.toView(user));
    }

    private static BusinessException invalidCredentials() {
        return new BusinessException("INVALID_CREDENTIALS", "用户名或密码错误，或账号已被停用", HttpStatus.UNAUTHORIZED);
    }
}
