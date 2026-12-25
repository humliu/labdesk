package com.labdesk.dto;

import com.labdesk.domain.EquipmentStatus;
import com.labdesk.domain.Priority;
import com.labdesk.domain.ReservationStatus;
import com.labdesk.domain.Role;
import com.labdesk.domain.WorkOrderStatus;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

public final class Dtos {
    private Dtos() {
    }

    public record LoginRequest(
            @NotBlank(message = "请输入用户名") String username,
            @NotBlank(message = "请输入密码") String password
    ) {
    }

    public record UserView(
            Long id,
            String username,
            String displayName,
            String email,
            String department,
            boolean enabled,
            Set<Role> roles,
            Instant createdAt
    ) {
    }

    public record LoginResponse(String token, Instant expiresAt, UserView user) {
    }

    public record UserCreateRequest(
            @NotBlank(message = "请输入用户名")
            @Pattern(regexp = "[A-Za-z0-9_.-]{3,40}", message = "用户名须为3至40位字母、数字或._-")
            String username,
            @NotBlank(message = "请输入初始密码")
            @Size(min = 8, max = 72, message = "密码长度须为8至72位")
            String password,
            @NotBlank(message = "请输入姓名") @Size(max = 60, message = "姓名不能超过60字") String displayName,
            @Email(message = "邮箱格式不正确") @Size(max = 120, message = "邮箱不能超过120字") String email,
            @Size(max = 80, message = "院系不能超过80字") String department,
            @NotEmpty(message = "至少选择一个角色") Set<Role> roles
    ) {
    }

    public record UserUpdateRequest(
            @NotBlank(message = "请输入姓名") @Size(max = 60, message = "姓名不能超过60字") String displayName,
            @Email(message = "邮箱格式不正确") @Size(max = 120, message = "邮箱不能超过120字") String email,
            @Size(max = 80, message = "院系不能超过80字") String department,
            @NotEmpty(message = "至少保留一个角色") Set<Role> roles,
            boolean enabled,
            @Size(min = 8, max = 72, message = "新密码长度须为8至72位") String newPassword
    ) {
    }

    public record CategoryView(Long id, String name, String description) {
    }

    public record CategoryRequest(
            @NotBlank(message = "请输入分类名称") @Size(max = 60, message = "分类名称不能超过60字") String name,
            @Size(max = 240, message = "分类说明不能超过240字") String description
    ) {
    }

    public record EquipmentView(
            Long id,
            String assetCode,
            String name,
            Long categoryId,
            String categoryName,
            String brandModel,
            String location,
            String description,
            EquipmentStatus operationalStatus,
            int maxDurationMinutes
    ) {
    }

    public record EquipmentRequest(
            @NotBlank(message = "请输入资产编号") @Size(max = 40, message = "资产编号不能超过40字") String assetCode,
            @NotBlank(message = "请输入设备名称") @Size(max = 100, message = "设备名称不能超过100字") String name,
            @NotNull(message = "请选择设备分类") Long categoryId,
            @NotBlank(message = "请输入品牌型号") @Size(max = 100, message = "品牌型号不能超过100字") String brandModel,
            @NotBlank(message = "请输入存放位置") @Size(max = 120, message = "存放位置不能超过120字") String location,
            @Size(max = 1000, message = "设备说明不能超过1000字") String description,
            @Min(value = 30, message = "单次最长预约不能少于30分钟")
            @Max(value = 240, message = "单次最长预约不能超过240分钟")
            int maxDurationMinutes
    ) {
    }

    public record EquipmentStatusRequest(@NotNull(message = "请选择设备状态") EquipmentStatus status) {
    }

    public record ReservationCreateRequest(
            @NotNull(message = "请选择预约设备") Long equipmentId,
            @NotNull(message = "请选择开始时间") LocalDateTime startTime,
            @NotNull(message = "请选择结束时间") LocalDateTime endTime,
            @NotBlank(message = "请填写使用用途") @Size(max = 300, message = "使用用途不能超过300字") String purpose
    ) {
    }

    public record ReservationDecisionRequest(
            @NotNull(message = "请选择审批结论") Boolean approved,
            @Size(max = 400, message = "审批意见不能超过400字") String note
    ) {
    }

    public record ReasonRequest(@Size(max = 400, message = "说明不能超过400字") String note) {
    }

    public record ReservationView(
            Long id,
            ReservationStatus status,
            Long equipmentId,
            String assetCode,
            String equipmentName,
            String categoryName,
            String location,
            Long applicantId,
            String applicantName,
            String applicantUsername,
            LocalDateTime startTime,
            LocalDateTime endTime,
            String purpose,
            String reviewerName,
            Instant reviewedAt,
            String decisionNote,
            Instant checkedOutAt,
            String checkedOutByName,
            Instant returnedAt,
            String returnedByName,
            String cancellationReason,
            String returnNote,
            boolean overdue,
            int maxDurationMinutes
    ) {
    }

    public record AvailabilitySlot(LocalDateTime start, LocalDateTime end, String state) {
    }

    public record DayAvailability(LocalDate date, List<AvailabilitySlot> slots) {
    }

    public record WorkOrderCreateRequest(
            @NotNull(message = "请选择故障设备") Long equipmentId,
            @NotBlank(message = "请输入故障标题") @Size(max = 100, message = "故障标题不能超过100字") String title,
            @NotBlank(message = "请描述故障现象") @Size(max = 1200, message = "故障描述不能超过1200字") String description,
            @NotNull(message = "请选择优先级") Priority priority
    ) {
    }

    public record WorkOrderResolveRequest(
            @NotBlank(message = "请填写处理结果") @Size(max = 1000, message = "处理结果不能超过1000字") String note
    ) {
    }

    public record WorkOrderView(
            Long id,
            Long equipmentId,
            String assetCode,
            String equipmentName,
            String location,
            String title,
            String description,
            Priority priority,
            WorkOrderStatus status,
            Long reporterId,
            String reporterName,
            String reporterUsername,
            String assigneeName,
            Instant createdAt,
            Instant startedAt,
            Instant resolvedAt,
            String resolutionNote
    ) {
    }

    public record AuditView(
            Long id,
            String actorUsername,
            String action,
            String entityType,
            Long entityId,
            String detail,
            Instant occurredAt
    ) {
    }

    public record PageView<T>(List<T> content, long totalElements, int page, int size, int totalPages) {
    }

    public record DashboardSummary(
            long totalEquipment,
            long availableEquipment,
            long maintenanceEquipment,
            long pendingReservations,
            long approvedReservations,
            long activeLoans,
            long overdueLoans,
            long openWorkOrders,
            long totalUsers
    ) {
    }

    public record TrendPoint(LocalDate date, long count) {
    }

    public record EquipmentUsage(
            Long equipmentId,
            String name,
            long bookings,
            double hours,
            EquipmentStatus status
    ) {
    }

    public record DashboardView(
            DashboardSummary summary,
            List<TrendPoint> reservationTrend,
            List<EquipmentUsage> topEquipment,
            Map<String, Long> categoryDistribution
    ) {
    }
}
