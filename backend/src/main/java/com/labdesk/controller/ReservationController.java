package com.labdesk.controller;

import com.labdesk.common.ApiResponse;
import com.labdesk.domain.ReservationStatus;
import com.labdesk.dto.Dtos.ReasonRequest;
import com.labdesk.dto.Dtos.ReservationCreateRequest;
import com.labdesk.dto.Dtos.ReservationDecisionRequest;
import com.labdesk.dto.Dtos.ReservationView;
import com.labdesk.service.ReservationService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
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

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/reservations")
public class ReservationController {
    private final ReservationService reservationService;

    public ReservationController(ReservationService reservationService) {
        this.reservationService = reservationService;
    }

    @GetMapping
    public ApiResponse<List<ReservationView>> list(
            @RequestParam(required = false) ReservationStatus status,
            @RequestParam(required = false) Long equipmentId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
            Authentication authentication
    ) {
        return ApiResponse.ok(reservationService.list(authentication.getName(), status, equipmentId, from, to));
    }

    @PostMapping
    public ApiResponse<ReservationView> create(
            @Valid @RequestBody ReservationCreateRequest request,
            Authentication authentication
    ) {
        return ApiResponse.ok("预约申请已提交", reservationService.create(authentication.getName(), request));
    }

    @PatchMapping("/{id}/decision")
    @PreAuthorize("hasAnyRole('EQUIPMENT_ADMIN','SYSTEM_ADMIN')")
    public ApiResponse<ReservationView> decide(
            @PathVariable Long id,
            @Valid @RequestBody ReservationDecisionRequest request,
            Authentication authentication
    ) {
        return ApiResponse.ok("审批结果已保存", reservationService.decide(id, request, authentication.getName()));
    }

    @PatchMapping("/{id}/cancel")
    public ApiResponse<ReservationView> cancel(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ReasonRequest request,
            Authentication authentication
    ) {
        return ApiResponse.ok("预约已取消",
                reservationService.cancel(id, request == null ? new ReasonRequest(null) : request, authentication.getName()));
    }

    @PatchMapping("/{id}/checkout")
    @PreAuthorize("hasAnyRole('EQUIPMENT_ADMIN','SYSTEM_ADMIN')")
    public ApiResponse<ReservationView> checkOut(@PathVariable Long id, Authentication authentication) {
        return ApiResponse.ok("设备已办理领用", reservationService.checkOut(id, authentication.getName()));
    }

    @PatchMapping("/{id}/no-show")
    @PreAuthorize("hasAnyRole('EQUIPMENT_ADMIN','SYSTEM_ADMIN')")
    public ApiResponse<ReservationView> markNoShow(@PathVariable Long id, Authentication authentication) {
        return ApiResponse.ok("已标记失约并释放时段", reservationService.markNoShow(id, authentication.getName()));
    }

    @PatchMapping("/{id}/return")
    @PreAuthorize("hasAnyRole('EQUIPMENT_ADMIN','SYSTEM_ADMIN')")
    public ApiResponse<ReservationView> returnEquipment(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ReasonRequest request,
            Authentication authentication
    ) {
        return ApiResponse.ok("设备已归还",
                reservationService.returnEquipment(id, request == null ? new ReasonRequest(null) : request,
                        authentication.getName()));
    }
}
