package com.labdesk.controller;

import com.labdesk.common.ApiResponse;
import com.labdesk.dto.Dtos.DashboardView;
import com.labdesk.service.InsightsService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private final InsightsService insightsService;

    public DashboardController(InsightsService insightsService) {
        this.insightsService = insightsService;
    }

    @GetMapping
    public ApiResponse<DashboardView> dashboard() {
        return ApiResponse.ok(insightsService.dashboard());
    }
}
