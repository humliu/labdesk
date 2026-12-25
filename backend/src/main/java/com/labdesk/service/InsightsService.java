package com.labdesk.service;

import com.labdesk.domain.AuditLog;
import com.labdesk.domain.Equipment;
import com.labdesk.domain.EquipmentStatus;
import com.labdesk.domain.Reservation;
import com.labdesk.domain.ReservationStatus;
import com.labdesk.domain.WorkOrderStatus;
import com.labdesk.dto.Dtos.AuditView;
import com.labdesk.dto.Dtos.DashboardSummary;
import com.labdesk.dto.Dtos.DashboardView;
import com.labdesk.dto.Dtos.EquipmentUsage;
import com.labdesk.dto.Dtos.PageView;
import com.labdesk.dto.Dtos.TrendPoint;
import com.labdesk.repository.AuditLogRepository;
import com.labdesk.repository.EquipmentRepository;
import com.labdesk.repository.ReservationRepository;
import com.labdesk.repository.UserRepository;
import com.labdesk.repository.WorkOrderRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class InsightsService {
    private static final Set<ReservationStatus> COUNTED_STATUSES = EnumSet.of(
            ReservationStatus.PENDING,
            ReservationStatus.APPROVED,
            ReservationStatus.CHECKED_OUT,
            ReservationStatus.RETURNED
    );

    private final ReservationRepository reservationRepository;
    private final EquipmentRepository equipmentRepository;
    private final WorkOrderRepository workOrderRepository;
    private final UserRepository userRepository;
    private final AuditLogRepository auditLogRepository;
    private final Clock clock;

    public InsightsService(
            ReservationRepository reservationRepository,
            EquipmentRepository equipmentRepository,
            WorkOrderRepository workOrderRepository,
            UserRepository userRepository,
            AuditLogRepository auditLogRepository,
            Clock clock
    ) {
        this.reservationRepository = reservationRepository;
        this.equipmentRepository = equipmentRepository;
        this.workOrderRepository = workOrderRepository;
        this.userRepository = userRepository;
        this.auditLogRepository = auditLogRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public DashboardView dashboard() {
        LocalDateTime now = LocalDateTime.now(clock);
        DashboardSummary summary = new DashboardSummary(
                equipmentRepository.count(),
                equipmentRepository.countByOperationalStatus(EquipmentStatus.AVAILABLE),
                equipmentRepository.countByOperationalStatus(EquipmentStatus.MAINTENANCE),
                reservationRepository.countByStatus(ReservationStatus.PENDING),
                reservationRepository.countByStatus(ReservationStatus.APPROVED),
                reservationRepository.countByStatus(ReservationStatus.CHECKED_OUT),
                reservationRepository.countByStatusAndEndTimeBefore(ReservationStatus.CHECKED_OUT, now),
                workOrderRepository.countByStatusIn(EnumSet.of(WorkOrderStatus.OPEN, WorkOrderStatus.IN_PROGRESS)),
                userRepository.count()
        );

        LocalDate today = now.toLocalDate();
        LocalDate firstDay = today.minusDays(6);
        List<Reservation> recent = reservationRepository.findSince(firstDay.atStartOfDay()).stream()
                .filter(r -> COUNTED_STATUSES.contains(r.getStatus()))
                .toList();

        Map<LocalDate, Long> counts = recent.stream()
                .collect(Collectors.groupingBy(r -> r.getStartTime().toLocalDate(), Collectors.counting()));
        List<TrendPoint> trend = new ArrayList<>();
        for (int offset = 0; offset < 7; offset++) {
            LocalDate day = firstDay.plusDays(offset);
            trend.add(new TrendPoint(day, counts.getOrDefault(day, 0L)));
        }

        LocalDateTime last30Days = now.minusDays(30);
        List<EquipmentUsage> top = recent.stream()
                .filter(r -> r.getStartTime().isAfter(last30Days))
                .collect(Collectors.groupingBy(r -> r.getEquipment().getId()))
                .values().stream()
                .map(items -> {
                    Equipment equipment = items.get(0).getEquipment();
                    long totalMinutes = items.stream()
                            .mapToLong(r -> Duration.between(r.getStartTime(), r.getEndTime()).toMinutes())
                            .sum();
                    return new EquipmentUsage(
                            equipment.getId(),
                            equipment.getName(),
                            items.size(),
                            Math.round(totalMinutes / 0.6) / 100.0,
                            equipment.getOperationalStatus()
                    );
                })
                .sorted(Comparator.comparingLong(EquipmentUsage::bookings).reversed()
                        .thenComparing(Comparator.comparingDouble(EquipmentUsage::hours).reversed())
                        .thenComparing(EquipmentUsage::name))
                .limit(5)
                .toList();

        Map<String, Long> categoryDistribution = new LinkedHashMap<>();
        List<Equipment> allEquipment = equipmentRepository.findAllWithCategory();
        allEquipment.stream()
                .collect(Collectors.groupingBy(e -> e.getCategory().getName(), Collectors.counting()))
                .entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .forEach(entry -> categoryDistribution.put(entry.getKey(), entry.getValue()));

        return new DashboardView(summary, trend, top, categoryDistribution);
    }

    @Transactional(readOnly = true)
    public PageView<AuditView> auditLogs(int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Page<AuditLog> result = auditLogRepository.findAllByOrderByOccurredAtDesc(PageRequest.of(safePage, safeSize));
        List<AuditView> content = result.getContent().stream()
                .map(log -> new AuditView(log.getId(), log.getActorUsername(), log.getAction(), log.getEntityType(),
                        log.getEntityId(), log.getDetail(), log.getOccurredAt()))
                .toList();
        return new PageView<>(content, result.getTotalElements(), result.getNumber(), result.getSize(),
                result.getTotalPages());
    }
}
