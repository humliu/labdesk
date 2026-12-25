package com.labdesk.config;

import com.labdesk.domain.Category;
import com.labdesk.domain.Equipment;
import com.labdesk.domain.EquipmentStatus;
import com.labdesk.domain.Priority;
import com.labdesk.domain.Reservation;
import com.labdesk.domain.ReservationStatus;
import com.labdesk.domain.Role;
import com.labdesk.domain.User;
import com.labdesk.domain.WorkOrder;
import com.labdesk.domain.WorkOrderStatus;
import com.labdesk.repository.CategoryRepository;
import com.labdesk.repository.EquipmentRepository;
import com.labdesk.repository.ReservationRepository;
import com.labdesk.repository.UserRepository;
import com.labdesk.repository.WorkOrderRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;

@Component
@ConditionalOnProperty(name = "app.demo-data", havingValue = "true", matchIfMissing = true)
public class DemoDataSeeder implements ApplicationRunner {
    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final EquipmentRepository equipmentRepository;
    private final ReservationRepository reservationRepository;
    private final WorkOrderRepository workOrderRepository;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;

    public DemoDataSeeder(
            UserRepository userRepository,
            CategoryRepository categoryRepository,
            EquipmentRepository equipmentRepository,
            ReservationRepository reservationRepository,
            WorkOrderRepository workOrderRepository,
            PasswordEncoder passwordEncoder,
            Clock clock
    ) {
        this.userRepository = userRepository;
        this.categoryRepository = categoryRepository;
        this.equipmentRepository = equipmentRepository;
        this.reservationRepository = reservationRepository;
        this.workOrderRepository = workOrderRepository;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (userRepository.count() > 0) {
            return;
        }
        User admin = user("admin", "Admin@LabDesk2026", "系统管理员", "admin@labdesk.local", "信息中心", Role.SYSTEM_ADMIN);
        User equipmentAdmin = user("equipadmin", "Equip@LabDesk2026", "陈启明", "equipment@labdesk.local", "实验设备处", Role.EQUIPMENT_ADMIN);
        User student1 = user("student01", "Student@LabDesk2026", "林晓雨", "student01@labdesk.local", "材料科学与工程学院", Role.USER);
        User student2 = user("student02", "Student@LabDesk2026", "周子航", "student02@labdesk.local", "信息学院", Role.USER);
        User teacher = user("teacher01", "Teacher@LabDesk2026", "王敏", "teacher01@labdesk.local", "化学科学与工程学院", Role.USER);

        Category analysis = category("分析检测", "色谱、光谱及理化分析设备");
        Category computing = category("计算与仿真", "高性能计算与数值仿真资源");
        Category electronics = category("电子测量", "通信、信号与电路测试仪器");
        Category manufacturing = category("加工制造", "材料试验、增材制造与精密加工");

        Equipment hplc = equipment("HPLC-01", "高效液相色谱仪", analysis, "Agilent 1260 Infinity II", "化学楼 A305", "用于药物、环境及食品样品中复杂组分的分离与定量分析。", EquipmentStatus.AVAILABLE, 180);
        Equipment ftir = equipment("FTIR-02", "傅里叶变换红外光谱仪", analysis, "Thermo Scientific Nicolet iS50", "材料楼 B208", "适用于有机物结构鉴定、材料表面官能团分析及粉末样品检测。", EquipmentStatus.AVAILABLE, 120);
        Equipment gpu = equipment("GPU-A100-03", "高性能 GPU 计算节点", computing, "NVIDIA A100 80GB", "信息楼 C401", "面向深度学习训练、科学计算和并行仿真的单节点 GPU 资源。", EquipmentStatus.AVAILABLE, 240);
        Equipment oscilloscope = equipment("MSO44-12", "四通道混合信号示波器", electronics, "Tektronix MSO44", "工程训练中心 D102", "支持高带宽模拟信号与数字总线联合调试，配备无源探头套件。", EquipmentStatus.AVAILABLE, 180);
        Equipment vna = equipment("VNA-E5080B-05", "矢量网络分析仪", electronics, "Keysight E5080B", "通信楼 E303", "用于射频器件 S 参数、阻抗匹配和滤波器频响测试。", EquipmentStatus.MAINTENANCE, 180);
        Equipment utm = equipment("UTM-C64-08", "微机控制万能材料试验机", manufacturing, "MTS Criterion C64", "工程训练中心 D105", "可完成金属与非金属材料的拉伸、压缩和弯曲性能测试。", EquipmentStatus.AVAILABLE, 240);
        Equipment printer = equipment("FDM-S5-06", "工业级 3D 打印机", manufacturing, "UltiMaker S5", "工程训练中心 D108", "用于结构件原型制造，支持两种材料同时打印。", EquipmentStatus.AVAILABLE, 180);
        Equipment cnc = equipment("CNC-VMC-02", "五轴精密加工中心", manufacturing, "DMG MORI DMU 50", "工程训练中心 D201", "适合复杂曲面零件的小批量精密加工，须由指导教师陪同操作。", EquipmentStatus.AVAILABLE, 240);
        equipmentRepository.save(equipment("AAS-04", "原子吸收分光光度计", analysis, "PerkinElmer PinAAcle 900T", "化学楼 A312", "已达到设备使用年限，完成资产报废审批后停用。", EquipmentStatus.RETIRED, 180));

        LocalDateTime now = LocalDateTime.now(clock);
        Instant nowInstant = clock.instant();
        LocalDate today = now.toLocalDate();

        // A live loan and an overdue loan make the release and exception flows visible on first start.
        reservation(student1, oscilloscope, now.minusMinutes(45), now.plusMinutes(105),
                "传感器采集电路联调", ReservationStatus.CHECKED_OUT, equipmentAdmin, nowInstant.minus(Duration.ofMinutes(30)), null);
        reservation(teacher, gpu, now.minusHours(3), now.minusMinutes(30),
                "材料热传导神经网络训练", ReservationStatus.CHECKED_OUT, equipmentAdmin, nowInstant.minus(Duration.ofHours(3)), null);

        reservation(student1, hplc, today.plusDays(1).atTime(LocalTime.of(9, 0)), today.plusDays(1).atTime(LocalTime.of(10, 30)),
                "水样中微量有机物含量测定", ReservationStatus.PENDING, null, null, null);
        reservation(student2, ftir, today.plusDays(1).atTime(13, 0), today.plusDays(1).atTime(15, 0),
                "聚合物薄膜官能团鉴定", ReservationStatus.APPROVED, equipmentAdmin, null, nowInstant.minus(Duration.ofHours(20)));
        reservation(student2, gpu, today.plusDays(2).atTime(9, 0), today.plusDays(2).atTime(11, 0),
                "图像分割模型消融实验", ReservationStatus.PENDING, null, null, null);
        reservation(student1, printer, today.plusDays(2).atTime(14, 0), today.plusDays(2).atTime(16, 0),
                "机械臂夹爪原型打印", ReservationStatus.APPROVED, equipmentAdmin, null, nowInstant.minus(Duration.ofHours(12)));
        reservation(teacher, cnc, today.plusDays(3).atTime(9, 0), today.plusDays(3).atTime(11, 30),
                "叶轮样件加工工艺验证", ReservationStatus.REJECTED, equipmentAdmin, null, nowInstant.minus(Duration.ofHours(8)));
        reservation(student2, utm, today.plusDays(3).atTime(14, 0), today.plusDays(3).atTime(16, 0),
                "铝合金拉伸性能测试", ReservationStatus.CANCELLED, null, null, null);

        Equipment[] historyEquipment = {hplc, ftir, gpu, oscilloscope, utm, printer, cnc};
        for (int offset = 1; offset <= 7; offset++) {
            Equipment item = historyEquipment[(offset - 1) % historyEquipment.length];
            int startHour = offset % 2 == 0 ? 14 : 9;
            reservation(offset % 2 == 0 ? student1 : student2, item,
                    today.minusDays(offset).atTime(startHour, 0),
                    today.minusDays(offset).atTime(startHour + 1, 30),
                    "课程实验与项目测试 " + offset, ReservationStatus.RETURNED,
                    equipmentAdmin, nowInstant.minus(Duration.ofDays(offset + 24)), nowInstant.minus(Duration.ofDays(offset + 26)));
        }

        WorkOrder active = new WorkOrder();
        active.setEquipment(vna);
        active.setReporter(student2);
        active.setAssignee(equipmentAdmin);
        active.setTitle("端口二驻波比异常漂移");
        active.setDescription("预热三十分钟后端口二驻波比持续漂移，已完成校准件排查，初步判断为测试端口连接器接触不良。");
        active.setPriority(Priority.HIGH);
        active.setStatus(WorkOrderStatus.IN_PROGRESS);
        active.setStartedAt(nowInstant.minus(Duration.ofHours(18)));
        workOrderRepository.save(active);

        WorkOrder open = new WorkOrder();
        open.setEquipment(printer);
        open.setReporter(student1);
        open.setTitle("喷头挤出温度波动");
        open.setDescription("打印第二层时出现间歇性欠挤出，屏幕温度读数在设定值附近反复波动，建议检查加热块与温度传感器。");
        open.setPriority(Priority.MEDIUM);
        open.setStatus(WorkOrderStatus.OPEN);
        workOrderRepository.save(open);

        WorkOrder resolved = new WorkOrder();
        resolved.setEquipment(ftir);
        resolved.setReporter(teacher);
        resolved.setAssignee(equipmentAdmin);
        resolved.setTitle("样品仓干燥剂指示失效");
        resolved.setDescription("样品仓湿度指示卡已变色，干燥模块指示灯常亮。");
        resolved.setPriority(Priority.LOW);
        resolved.setStatus(WorkOrderStatus.RESOLVED);
        resolved.setStartedAt(nowInstant.minus(Duration.ofDays(9)));
        resolved.setResolvedAt(nowInstant.minus(Duration.ofDays(8)));
        resolved.setResolutionNote("更换干燥剂与湿度指示卡，复测样品仓湿度稳定，设备已恢复使用。");
        workOrderRepository.save(resolved);
    }

    private User user(String username, String rawPassword, String name, String email, String department, Role role) {
        User user = new User();
        user.setUsername(username);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setDisplayName(name);
        user.setEmail(email);
        user.setDepartment(department);
        user.setRoles(Set.of(role));
        user.setEnabled(true);
        return userRepository.save(user);
    }

    private Category category(String name, String description) {
        Category category = new Category();
        category.setName(name);
        category.setDescription(description);
        return categoryRepository.save(category);
    }

    private Equipment equipment(
            String code,
            String name,
            Category category,
            String brandModel,
            String location,
            String description,
            EquipmentStatus status,
            int maxDuration
    ) {
        Equipment equipment = new Equipment();
        equipment.setAssetCode(code);
        equipment.setName(name);
        equipment.setCategory(category);
        equipment.setBrandModel(brandModel);
        equipment.setLocation(location);
        equipment.setDescription(description);
        equipment.setOperationalStatus(status);
        equipment.setMaxDurationMinutes(maxDuration);
        return equipmentRepository.save(equipment);
    }

    private void reservation(
            User applicant,
            Equipment equipment,
            LocalDateTime start,
            LocalDateTime end,
            String purpose,
            ReservationStatus status,
            User manager,
            Instant returnedAt,
            Instant reviewedAt
    ) {
        Reservation reservation = new Reservation();
        reservation.setApplicant(applicant);
        reservation.setEquipment(equipment);
        reservation.setStartTime(start);
        reservation.setEndTime(end);
        reservation.setPurpose(purpose);
        reservation.setStatus(status);
        if (status == ReservationStatus.APPROVED || status == ReservationStatus.REJECTED
                || status == ReservationStatus.CHECKED_OUT || status == ReservationStatus.RETURNED) {
            reservation.setReviewer(manager);
            reservation.setReviewedAt(reviewedAt == null ? returnedAt : reviewedAt);
            reservation.setDecisionNote(status == ReservationStatus.REJECTED ? "申请时段与设备维护安排冲突" : "审批通过，请按时领用");
        }
        if (status == ReservationStatus.CHECKED_OUT) {
            reservation.setCheckedOutAt(returnedAt == null ? clock.instant() : returnedAt);
            reservation.setCheckedOutBy(manager);
        }
        if (status == ReservationStatus.RETURNED) {
            reservation.setCheckedOutAt(returnedAt.minus(Duration.ofMinutes(80)));
            reservation.setCheckedOutBy(manager);
            reservation.setReturnedAt(returnedAt);
            reservation.setReturnedBy(manager);
            reservation.setReturnNote("外观及附件核验正常");
        }
        if (status == ReservationStatus.CANCELLED) {
            reservation.setCancellationReason("实验安排调整，申请人主动取消");
        }
        if (status == ReservationStatus.REJECTED) {
            reservation.setCancellationReason(null);
        }
        reservationRepository.save(reservation);
    }
}
