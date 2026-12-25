package com.labdesk.controller;

import com.labdesk.common.ApiResponse;
import com.labdesk.domain.EquipmentStatus;
import com.labdesk.dto.Dtos.CategoryRequest;
import com.labdesk.dto.Dtos.CategoryView;
import com.labdesk.dto.Dtos.DayAvailability;
import com.labdesk.dto.Dtos.EquipmentRequest;
import com.labdesk.dto.Dtos.EquipmentStatusRequest;
import com.labdesk.dto.Dtos.EquipmentView;
import com.labdesk.service.EquipmentService;
import com.labdesk.service.ReservationService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api")
public class EquipmentController {
    private final EquipmentService equipmentService;
    private final ReservationService reservationService;

    public EquipmentController(EquipmentService equipmentService, ReservationService reservationService) {
        this.equipmentService = equipmentService;
        this.reservationService = reservationService;
    }

    @GetMapping("/equipments")
    public ApiResponse<List<EquipmentView>> search(
            @RequestParam(required = false) EquipmentStatus status,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String keyword
    ) {
        return ApiResponse.ok(equipmentService.search(status, categoryId, keyword));
    }

    @GetMapping("/equipments/{id}")
    public ApiResponse<EquipmentView> get(@PathVariable Long id) {
        return ApiResponse.ok(equipmentService.get(id));
    }

    @GetMapping("/equipments/{id}/availability")
    public ApiResponse<DayAvailability> availability(
            @PathVariable Long id,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ApiResponse.ok(reservationService.dayAvailability(id, date));
    }

    @GetMapping("/categories")
    public ApiResponse<List<CategoryView>> categories() {
        return ApiResponse.ok(equipmentService.categories());
    }

    @PostMapping("/equipments")
    @PreAuthorize("hasAnyRole('EQUIPMENT_ADMIN','SYSTEM_ADMIN')")
    public ApiResponse<EquipmentView> create(@Valid @RequestBody EquipmentRequest request, Authentication authentication) {
        return ApiResponse.ok("设备已新增", equipmentService.create(request, authentication.getName()));
    }

    @PutMapping("/equipments/{id}")
    @PreAuthorize("hasAnyRole('EQUIPMENT_ADMIN','SYSTEM_ADMIN')")
    public ApiResponse<EquipmentView> update(
            @PathVariable Long id,
            @Valid @RequestBody EquipmentRequest request,
            Authentication authentication
    ) {
        return ApiResponse.ok("设备资料已更新", equipmentService.update(id, request, authentication.getName()));
    }

    @PatchMapping("/equipments/{id}/status")
    @PreAuthorize("hasAnyRole('EQUIPMENT_ADMIN','SYSTEM_ADMIN')")
    public ApiResponse<EquipmentView> changeStatus(
            @PathVariable Long id,
            @Valid @RequestBody EquipmentStatusRequest request,
            Authentication authentication
    ) {
        return ApiResponse.ok("设备状态已更新", equipmentService.changeStatus(id, request, authentication.getName()));
    }

    @PostMapping("/categories")
    @PreAuthorize("hasAnyRole('EQUIPMENT_ADMIN','SYSTEM_ADMIN')")
    public ApiResponse<CategoryView> createCategory(
            @Valid @RequestBody CategoryRequest request,
            Authentication authentication
    ) {
        return ApiResponse.ok("分类已新增", equipmentService.createCategory(request, authentication.getName()));
    }
}
