package com.labdesk.service;

import com.labdesk.common.BusinessException;
import com.labdesk.domain.Equipment;
import com.labdesk.domain.EquipmentStatus;
import com.labdesk.domain.Role;
import com.labdesk.domain.User;
import com.labdesk.domain.WorkOrder;
import com.labdesk.domain.WorkOrderStatus;
import com.labdesk.dto.Dtos.WorkOrderCreateRequest;
import com.labdesk.dto.Dtos.WorkOrderResolveRequest;
import com.labdesk.dto.Dtos.WorkOrderView;
import com.labdesk.repository.EquipmentRepository;
import com.labdesk.repository.ReservationRepository;
import com.labdesk.repository.WorkOrderRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class WorkOrderService {
    private final WorkOrderRepository workOrderRepository;
    private final EquipmentRepository equipmentRepository;
    private final ReservationRepository reservationRepository;
    private final UserService userService;
    private final AuditService auditService;

    public WorkOrderService(
            WorkOrderRepository workOrderRepository,
            EquipmentRepository equipmentRepository,
            ReservationRepository reservationRepository,
            UserService userService,
            AuditService auditService
    ) {
        this.workOrderRepository = workOrderRepository;
        this.equipmentRepository = equipmentRepository;
        this.reservationRepository = reservationRepository;
        this.userService = userService;
        this.auditService = auditService;
    }

    @Transactional
    public WorkOrderView create(String actor, WorkOrderCreateRequest request) {
        Equipment equipment = equipmentRepository.findById(request.equipmentId())
                .orElseThrow(() -> BusinessException.notFound("EQUIPMENT_NOT_FOUND", "设备不存在"));
        if (equipment.getOperationalStatus() == EquipmentStatus.MAINTENANCE) {
            throw BusinessException.conflict("ALREADY_IN_MAINTENANCE", "该设备已处于维修状态，无需重复报修");
        }
        if (equipment.getOperationalStatus() == EquipmentStatus.RETIRED) {
            throw BusinessException.conflict("EQUIPMENT_RETIRED", "已停用设备不能提交维修工单");
        }
        User reporter = userService.current(actor);
        WorkOrder order = new WorkOrder();
        order.setEquipment(equipment);
        order.setReporter(reporter);
        order.setTitle(request.title().trim());
        order.setDescription(request.description().trim());
        order.setPriority(request.priority());
        order.setStatus(WorkOrderStatus.OPEN);
        workOrderRepository.save(order);
        auditService.record(actor, "CREATE_WORK_ORDER", "WORK_ORDER", order.getId(),
                equipment.getAssetCode() + "：" + request.title().trim());
        return toView(order);
    }

    @Transactional
    public WorkOrderView start(Long id, String actor) {
        WorkOrder order = lockWorkOrder(id);
        if (order.getStatus() != WorkOrderStatus.OPEN) {
            throw BusinessException.conflict("INVALID_STATE", "只有待处理的工单可以开始维修");
        }
        Equipment equipment = order.getEquipment();
        if (equipment.getOperationalStatus() != EquipmentStatus.AVAILABLE) {
            throw BusinessException.conflict("EQUIPMENT_UNAVAILABLE", "设备当前不处于可维修状态");
        }
        if (reservationRepository.countByEquipmentIdAndStatusIn(
                equipment.getId(), ReservationPolicy.BLOCKING_STATUSES) > 0) {
            throw BusinessException.conflict("ACTIVE_RESERVATIONS_EXIST",
                    "该设备仍有待审批、已批准或使用中的预约，请先处理预约后再开始维修");
        }
        User assignee = userService.current(actor);
        order.setStatus(WorkOrderStatus.IN_PROGRESS);
        order.setAssignee(assignee);
        order.setStartedAt(java.time.Instant.now());
        equipment.setOperationalStatus(EquipmentStatus.MAINTENANCE);
        auditService.record(actor, "START_WORK_ORDER", "WORK_ORDER", order.getId(),
                equipment.getAssetCode() + " 进入维修，设备停止预约");
        return toView(order);
    }

    @Transactional
    public WorkOrderView resolve(Long id, WorkOrderResolveRequest request, String actor) {
        WorkOrder order = lockWorkOrder(id);
        if (order.getStatus() != WorkOrderStatus.IN_PROGRESS) {
            throw BusinessException.conflict("INVALID_STATE", "只有维修中的工单可以完成维修");
        }
        Equipment equipment = order.getEquipment();
        if (equipment.getOperationalStatus() != EquipmentStatus.MAINTENANCE) {
            throw BusinessException.conflict("EQUIPMENT_STATE_MISMATCH", "设备状态与工单状态不一致，无法完成维修");
        }
        order.setStatus(WorkOrderStatus.RESOLVED);
        order.setResolvedAt(java.time.Instant.now());
        order.setResolutionNote(request.note().trim());
        equipment.setOperationalStatus(EquipmentStatus.AVAILABLE);
        auditService.record(actor, "RESOLVE_WORK_ORDER", "WORK_ORDER", order.getId(),
                equipment.getAssetCode() + " 完成维修并恢复可预约");
        return toView(order);
    }

    @Transactional(readOnly = true)
    public List<WorkOrderView> list(String actor, WorkOrderStatus status, Long equipmentId) {
        User current = userService.current(actor);
        boolean manager = current.getRoles().contains(Role.EQUIPMENT_ADMIN)
                || current.getRoles().contains(Role.SYSTEM_ADMIN);
        String actorFilter = manager ? null : current.getUsername();
        return workOrderRepository.search(actorFilter, status, equipmentId).stream().map(WorkOrderService::toView).toList();
    }

    private WorkOrder lockWorkOrder(Long id) {
        WorkOrder pointer = workOrderRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("WORK_ORDER_NOT_FOUND", "工单不存在"));
        Equipment equipment = equipmentRepository.findByIdForUpdate(pointer.getEquipment().getId())
                .orElseThrow(() -> BusinessException.notFound("EQUIPMENT_NOT_FOUND", "设备不存在"));
        WorkOrder locked = workOrderRepository.findByIdForUpdate(id)
                .orElseThrow(() -> BusinessException.notFound("WORK_ORDER_NOT_FOUND", "工单不存在"));
        if (!locked.getEquipment().getId().equals(equipment.getId())) {
            throw new IllegalStateException("Work order equipment changed unexpectedly");
        }
        return locked;
    }

    public static WorkOrderView toView(WorkOrder order) {
        User assignee = order.getAssignee();
        return new WorkOrderView(
                order.getId(),
                order.getEquipment().getId(),
                order.getEquipment().getAssetCode(),
                order.getEquipment().getName(),
                order.getEquipment().getLocation(),
                order.getTitle(),
                order.getDescription(),
                order.getPriority(),
                order.getStatus(),
                order.getReporter().getId(),
                order.getReporter().getDisplayName(),
                order.getReporter().getUsername(),
                assignee == null ? null : assignee.getDisplayName(),
                order.getCreatedAt(),
                order.getStartedAt(),
                order.getResolvedAt(),
                order.getResolutionNote()
        );
    }
}
