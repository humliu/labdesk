package com.labdesk.controller;

import com.labdesk.common.ApiResponse;
import com.labdesk.domain.WorkOrderStatus;
import com.labdesk.dto.Dtos.WorkOrderCreateRequest;
import com.labdesk.dto.Dtos.WorkOrderResolveRequest;
import com.labdesk.dto.Dtos.WorkOrderView;
import com.labdesk.service.WorkOrderService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/work-orders")
public class WorkOrderController {
    private final WorkOrderService workOrderService;

    public WorkOrderController(WorkOrderService workOrderService) {
        this.workOrderService = workOrderService;
    }

    @GetMapping
    public ApiResponse<List<WorkOrderView>> list(
            @RequestParam(required = false) WorkOrderStatus status,
            @RequestParam(required = false) Long equipmentId,
            Authentication authentication
    ) {
        return ApiResponse.ok(workOrderService.list(authentication.getName(), status, equipmentId));
    }

    @PostMapping
    public ApiResponse<WorkOrderView> create(
            @Valid @RequestBody WorkOrderCreateRequest request,
            Authentication authentication
    ) {
        return ApiResponse.ok("报修工单已提交", workOrderService.create(authentication.getName(), request));
    }

    @PatchMapping("/{id}/start")
    @PreAuthorize("hasAnyRole('EQUIPMENT_ADMIN','SYSTEM_ADMIN')")
    public ApiResponse<WorkOrderView> start(@PathVariable Long id, Authentication authentication) {
        return ApiResponse.ok("设备已进入维修状态", workOrderService.start(id, authentication.getName()));
    }

    @PatchMapping("/{id}/resolve")
    @PreAuthorize("hasAnyRole('EQUIPMENT_ADMIN','SYSTEM_ADMIN')")
    public ApiResponse<WorkOrderView> resolve(
            @PathVariable Long id,
            @Valid @RequestBody WorkOrderResolveRequest request,
            Authentication authentication
    ) {
        return ApiResponse.ok("维修已完成，设备已恢复可用", workOrderService.resolve(id, request, authentication.getName()));
    }
}
