package com.labdesk.controller;

import com.labdesk.common.ApiResponse;
import com.labdesk.dto.Dtos.AuditView;
import com.labdesk.dto.Dtos.PageView;
import com.labdesk.dto.Dtos.UserCreateRequest;
import com.labdesk.dto.Dtos.UserUpdateRequest;
import com.labdesk.dto.Dtos.UserView;
import com.labdesk.service.InsightsService;
import com.labdesk.service.UserService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('SYSTEM_ADMIN')")
public class AdminController {
    private final UserService userService;
    private final InsightsService insightsService;

    public AdminController(UserService userService, InsightsService insightsService) {
        this.userService = userService;
        this.insightsService = insightsService;
    }

    @GetMapping("/users")
    public ApiResponse<List<UserView>> users() {
        return ApiResponse.ok(userService.list());
    }

    @PostMapping("/users")
    public ApiResponse<UserView> createUser(
            @Valid @RequestBody UserCreateRequest request,
            Authentication authentication
    ) {
        return ApiResponse.ok("账号已创建", userService.create(request, authentication.getName()));
    }

    @PutMapping("/users/{id}")
    public ApiResponse<UserView> updateUser(
            @PathVariable Long id,
            @Valid @RequestBody UserUpdateRequest request,
            Authentication authentication
    ) {
        return ApiResponse.ok("账号已更新", userService.update(id, request, authentication.getName()));
    }

    @GetMapping("/audit-logs")
    public ApiResponse<PageView<AuditView>> auditLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ApiResponse.ok(insightsService.auditLogs(page, size));
    }
}
