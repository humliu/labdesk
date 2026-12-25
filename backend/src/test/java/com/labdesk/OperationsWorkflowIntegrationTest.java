package com.labdesk;

import com.labdesk.common.BusinessException;
import com.labdesk.domain.Category;
import com.labdesk.domain.Equipment;
import com.labdesk.domain.EquipmentStatus;
import com.labdesk.domain.ReservationStatus;
import com.labdesk.domain.Role;
import com.labdesk.domain.User;
import com.labdesk.domain.WorkOrderStatus;
import com.labdesk.dto.Dtos.ReasonRequest;
import com.labdesk.dto.Dtos.ReservationCreateRequest;
import com.labdesk.dto.Dtos.ReservationDecisionRequest;
import com.labdesk.dto.Dtos.ReservationView;
import com.labdesk.dto.Dtos.WorkOrderCreateRequest;
import com.labdesk.dto.Dtos.WorkOrderResolveRequest;
import com.labdesk.dto.Dtos.WorkOrderView;
import com.labdesk.domain.Priority;
import com.labdesk.repository.AuditLogRepository;
import com.labdesk.repository.CategoryRepository;
import com.labdesk.repository.EquipmentRepository;
import com.labdesk.repository.ReservationRepository;
import com.labdesk.repository.UserRepository;
import com.labdesk.repository.WorkOrderRepository;
import com.labdesk.service.ReservationService;
import com.labdesk.service.WorkOrderService;
import com.labdesk.support.MutableClock;
import com.labdesk.support.TestClockConfig;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDateTime;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
@Import(TestClockConfig.class)
class OperationsWorkflowIntegrationTest {
    @Autowired ReservationService reservationService;
    @Autowired WorkOrderService workOrderService;
    @Autowired UserRepository userRepository;
    @Autowired CategoryRepository categoryRepository;
    @Autowired EquipmentRepository equipmentRepository;
    @Autowired ReservationRepository reservationRepository;
    @Autowired WorkOrderRepository workOrderRepository;
    @Autowired AuditLogRepository auditLogRepository;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired MutableClock clock;

    private User applicant;
    private User manager;
    private Equipment equipment;

    @BeforeEach
    void setUp() {
        workOrderRepository.deleteAll();
        reservationRepository.deleteAll();
        equipmentRepository.deleteAll();
        categoryRepository.deleteAll();
        auditLogRepository.deleteAll();
        userRepository.deleteAll();
        clock.set(LocalDateTime.of(2026, 12, 24, 9, 0));

        applicant = saveUser("workflow-user", "流程测试用户", Role.USER);
        manager = saveUser("workflow-manager", "流程测试管理员", Role.EQUIPMENT_ADMIN);
        Category category = new Category();
        category.setName("流程测试分类");
        category = categoryRepository.save(category);
        equipment = new Equipment();
        equipment.setAssetCode("FLOW-01");
        equipment.setName("流程测试分析仪");
        equipment.setCategory(category);
        equipment.setBrandModel("FLOW-M1");
        equipment.setLocation("流程实验室");
        equipment.setOperationalStatus(EquipmentStatus.AVAILABLE);
        equipment.setMaxDurationMinutes(180);
        equipment = equipmentRepository.save(equipment);
    }

    @Test
    void reservationFollowsApprovalCheckoutReturnLifecycleAndRejectsInvalidTransitions() {
        LocalDateTime start = LocalDateTime.of(2026, 12, 24, 10, 0);
        LocalDateTime end = LocalDateTime.of(2026, 12, 24, 11, 0);
        ReservationView created = reservationService.create(applicant.getUsername(),
                new ReservationCreateRequest(equipment.getId(), start, end, "流程状态机测试"));
        assertThat(created.status()).isEqualTo(ReservationStatus.PENDING);

        clock.set(LocalDateTime.of(2026, 12, 24, 9, 5));
        ReservationView approved = reservationService.decide(created.id(),
                new ReservationDecisionRequest(true, "批准，按时领用"), manager.getUsername());
        assertThat(approved.status()).isEqualTo(ReservationStatus.APPROVED);
        assertThat(approved.reviewerName()).isEqualTo(manager.getDisplayName());

        clock.set(LocalDateTime.of(2026, 12, 24, 9, 30));
        assertThatThrownBy(() -> reservationService.checkOut(created.id(), manager.getUsername()))
                .isInstanceOfSatisfying(BusinessException.class, ex -> assertThat(ex.getCode()).isEqualTo("TOO_EARLY"));

        clock.set(LocalDateTime.of(2026, 12, 24, 9, 50));
        ReservationView checkedOut = reservationService.checkOut(created.id(), manager.getUsername());
        assertThat(checkedOut.status()).isEqualTo(ReservationStatus.CHECKED_OUT);
        assertThat(checkedOut.checkedOutAt()).isNotNull();
        assertThatThrownBy(() -> reservationService.cancel(created.id(), new ReasonRequest("不应成功"), applicant.getUsername()))
                .isInstanceOfSatisfying(BusinessException.class, ex -> assertThat(ex.getCode()).isEqualTo("INVALID_STATE"));

        clock.set(LocalDateTime.of(2026, 12, 24, 10, 20));
        ReservationView returned = reservationService.returnEquipment(created.id(),
                new ReasonRequest("外观及附件完好"), manager.getUsername());
        assertThat(returned.status()).isEqualTo(ReservationStatus.RETURNED);
        assertThat(returned.returnedAt()).isNotNull();
        assertThat(returned.returnNote()).isEqualTo("外观及附件完好");
        assertThatThrownBy(() -> reservationService.returnEquipment(created.id(),
                new ReasonRequest("重复归还"), manager.getUsername()))
                .isInstanceOfSatisfying(BusinessException.class, ex -> assertThat(ex.getCode()).isEqualTo("INVALID_STATE"));
    }

    @Test
    void workOrderMaintenanceClosesBookingAndResolvingItReopensEquipment() {
        ReservationView pending = reservationService.create(applicant.getUsername(),
                new ReservationCreateRequest(equipment.getId(),
                        LocalDateTime.of(2026, 12, 24, 10, 0), LocalDateTime.of(2026, 12, 24, 11, 0), "待审批占用"));
        WorkOrderView order = workOrderService.create(applicant.getUsername(),
                new WorkOrderCreateRequest(equipment.getId(), "基线漂移", "开机预热后基线持续漂移，重复校准无改善。", Priority.HIGH));
        assertThat(order.status()).isEqualTo(WorkOrderStatus.OPEN);

        assertThatThrownBy(() -> workOrderService.start(order.id(), manager.getUsername()))
                .isInstanceOfSatisfying(BusinessException.class, ex -> assertThat(ex.getCode()).isEqualTo("ACTIVE_RESERVATIONS_EXIST"));

        reservationService.cancel(pending.id(), new ReasonRequest("设备需维修，取消预约"), applicant.getUsername());
        WorkOrderView started = workOrderService.start(order.id(), manager.getUsername());
        assertThat(started.status()).isEqualTo(WorkOrderStatus.IN_PROGRESS);
        assertThat(equipmentRepository.findById(equipment.getId()).orElseThrow().getOperationalStatus())
                .isEqualTo(EquipmentStatus.MAINTENANCE);

        clock.set(LocalDateTime.of(2026, 12, 24, 9, 10));
        assertThatThrownBy(() -> reservationService.create(applicant.getUsername(),
                new ReservationCreateRequest(equipment.getId(),
                        LocalDateTime.of(2026, 12, 24, 12, 0), LocalDateTime.of(2026, 12, 24, 13, 0), "维修期间预约")))
                .isInstanceOfSatisfying(BusinessException.class, ex -> assertThat(ex.getCode()).isEqualTo("EQUIPMENT_UNAVAILABLE"));

        WorkOrderView resolved = workOrderService.resolve(order.id(),
                new WorkOrderResolveRequest("更换光源并重新校准，连续运行测试稳定。"), manager.getUsername());
        assertThat(resolved.status()).isEqualTo(WorkOrderStatus.RESOLVED);
        assertThat(resolved.resolutionNote()).contains("更换光源");
        assertThat(equipmentRepository.findById(equipment.getId()).orElseThrow().getOperationalStatus())
                .isEqualTo(EquipmentStatus.AVAILABLE);
        ReservationView reopened = reservationService.create(applicant.getUsername(),
                new ReservationCreateRequest(equipment.getId(),
                        LocalDateTime.of(2026, 12, 24, 12, 0), LocalDateTime.of(2026, 12, 24, 13, 0), "维修完成后预约"));
        assertThat(reopened.status()).isEqualTo(ReservationStatus.PENDING);
    }

    private User saveUser(String username, String displayName, Role role) {
        User user = new User();
        user.setUsername(username);
        user.setPasswordHash(passwordEncoder.encode("Workflow@2026"));
        user.setDisplayName(displayName);
        user.setRoles(Set.of(role));
        return userRepository.save(user);
    }
}
