package com.labdesk.service;

import com.labdesk.common.BusinessException;
import com.labdesk.domain.Equipment;
import com.labdesk.domain.EquipmentStatus;
import com.labdesk.domain.Reservation;
import com.labdesk.domain.ReservationStatus;
import com.labdesk.domain.Role;
import com.labdesk.domain.User;
import com.labdesk.dto.Dtos.AvailabilitySlot;
import com.labdesk.dto.Dtos.DayAvailability;
import com.labdesk.dto.Dtos.ReasonRequest;
import com.labdesk.dto.Dtos.ReservationCreateRequest;
import com.labdesk.dto.Dtos.ReservationDecisionRequest;
import com.labdesk.dto.Dtos.ReservationView;
import com.labdesk.repository.EquipmentRepository;
import com.labdesk.repository.ReservationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

@Service
public class ReservationService {
    private final ReservationRepository reservationRepository;
    private final EquipmentRepository equipmentRepository;
    private final UserService userService;
    private final AuditService auditService;
    private final Clock clock;

    public ReservationService(
            ReservationRepository reservationRepository,
            EquipmentRepository equipmentRepository,
            UserService userService,
            AuditService auditService,
            Clock clock
    ) {
        this.reservationRepository = reservationRepository;
        this.equipmentRepository = equipmentRepository;
        this.userService = userService;
        this.auditService = auditService;
        this.clock = clock;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ReservationView create(String actor, ReservationCreateRequest request) {
        LocalDateTime now = LocalDateTime.now(clock);
        validateRequestedWindow(request.startTime(), request.endTime(), now, ReservationPolicy.MAX_DURATION_MINUTES);

        // Every write path for one device takes this row lock first. Conflict checks and inserts
        // are therefore serialized per device without locking rows belonging to other devices.
        // READ_COMMITTED is intentional: MySQL's default REPEATABLE_READ snapshot could predate
        // the lock wait and hide the reservation just committed by the previous lock holder.
        Equipment equipment = equipmentRepository.findByIdForUpdate(request.equipmentId())
                .orElseThrow(() -> BusinessException.notFound("EQUIPMENT_NOT_FOUND", "设备不存在"));
        User applicant = userService.current(actor);
        if (equipment.getOperationalStatus() != EquipmentStatus.AVAILABLE) {
            throw BusinessException.conflict("EQUIPMENT_UNAVAILABLE", "该设备当前不可预约，请选择其他设备");
        }
        int maxMinutes = Math.min(equipment.getMaxDurationMinutes(), ReservationPolicy.MAX_DURATION_MINUTES);
        validateRequestedWindow(request.startTime(), request.endTime(), now, maxMinutes);
        if (reservationRepository.hasOverlap(
                equipment.getId(), request.startTime(), request.endTime(),
                ReservationPolicy.BLOCKING_STATUSES, null)) {
            throw BusinessException.conflict("TIME_CONFLICT", "该时段已被预约，请选择其他时间");
        }

        Reservation reservation = new Reservation();
        reservation.setApplicant(applicant);
        reservation.setEquipment(equipment);
        reservation.setStartTime(request.startTime());
        reservation.setEndTime(request.endTime());
        reservation.setPurpose(request.purpose().trim());
        reservation.setStatus(ReservationStatus.PENDING);
        reservationRepository.save(reservation);
        auditService.record(actor, "CREATE_RESERVATION", "RESERVATION", reservation.getId(),
                equipment.getAssetCode() + " " + request.startTime() + " 至 " + request.endTime());
        return toView(reservation);
    }

    @Transactional
    public ReservationView decide(Long id, ReservationDecisionRequest request, String actor) {
        Reservation reservation = lockReservation(id);
        if (reservation.getStatus() != ReservationStatus.PENDING) {
            throw BusinessException.conflict("INVALID_STATE", "只有待审批预约可以批准或驳回");
        }
        User reviewer = userService.current(actor);
        LocalDateTime now = LocalDateTime.now(clock);
        String note = clean(request.note());
        if (Boolean.TRUE.equals(request.approved())) {
            if (reservation.getEquipment().getOperationalStatus() != EquipmentStatus.AVAILABLE) {
                throw BusinessException.conflict("EQUIPMENT_UNAVAILABLE", "设备当前不可用，不能批准预约");
            }
            if (!now.isBefore(reservation.getStartTime())) {
                throw BusinessException.conflict("RESERVATION_STARTED", "预约开始时间已到，不能再批准");
            }
            if (reservationRepository.hasOverlap(
                    reservation.getEquipment().getId(), reservation.getStartTime(), reservation.getEndTime(),
                    ReservationPolicy.BLOCKING_STATUSES, reservation.getId())) {
                throw BusinessException.conflict("TIME_CONFLICT", "该时段与有效预约冲突，不能批准");
            }
            reservation.setStatus(ReservationStatus.APPROVED);
            reservation.setDecisionNote(note.isEmpty() ? "审批通过" : note);
        } else {
            reservation.setStatus(ReservationStatus.REJECTED);
            reservation.setDecisionNote(note.isEmpty() ? "申请未通过" : note);
        }
        reservation.setReviewer(reviewer);
        reservation.setReviewedAt(clock.instant());
        auditService.record(actor, Boolean.TRUE.equals(request.approved()) ? "APPROVE_RESERVATION" : "REJECT_RESERVATION",
                "RESERVATION", reservation.getId(), reservation.getDecisionNote());
        return toView(reservation);
    }

    @Transactional
    public ReservationView cancel(Long id, ReasonRequest request, String actor) {
        Reservation reservation = lockReservation(id);
        if (!reservation.getApplicant().getUsername().equalsIgnoreCase(actor)) {
            throw BusinessException.forbidden("只能取消自己提交的预约");
        }
        if (reservation.getStatus() != ReservationStatus.PENDING
                && reservation.getStatus() != ReservationStatus.APPROVED) {
            throw BusinessException.conflict("INVALID_STATE", "当前状态的预约不能取消");
        }
        if (!LocalDateTime.now(clock).isBefore(reservation.getStartTime())) {
            throw BusinessException.conflict("RESERVATION_STARTED", "预约已开始，不能取消；请联系设备管理员处理");
        }
        reservation.setStatus(ReservationStatus.CANCELLED);
        reservation.setCancellationReason(clean(request.note()).isEmpty() ? "申请人取消预约" : request.note().trim());
        auditService.record(actor, "CANCEL_RESERVATION", "RESERVATION", reservation.getId(),
                reservation.getEquipment().getAssetCode());
        return toView(reservation);
    }

    @Transactional
    public ReservationView checkOut(Long id, String actor) {
        Reservation reservation = lockReservation(id);
        if (reservation.getStatus() != ReservationStatus.APPROVED) {
            throw BusinessException.conflict("INVALID_STATE", "只有已批准且待领用的预约可以领用");
        }
        if (reservation.getEquipment().getOperationalStatus() != EquipmentStatus.AVAILABLE) {
            throw BusinessException.conflict("EQUIPMENT_UNAVAILABLE", "设备当前不可用，不能办理领用");
        }
        LocalDateTime now = LocalDateTime.now(clock);
        LocalDateTime earliest = reservation.getStartTime().minusMinutes(ReservationPolicy.CHECK_IN_EARLY_MINUTES);
        LocalDateTime latest = reservation.getStartTime().plusMinutes(ReservationPolicy.CHECK_IN_GRACE_MINUTES);
        if (now.isBefore(earliest)) {
            throw BusinessException.conflict("TOO_EARLY", "只能在预约开始前15分钟内办理领用");
        }
        if (now.isAfter(latest)) {
            throw BusinessException.conflict("CHECK_IN_EXPIRED", "已超过开始后30分钟保留时间，请标记失约并释放时段");
        }
        User operator = userService.current(actor);
        reservation.setStatus(ReservationStatus.CHECKED_OUT);
        reservation.setCheckedOutAt(clock.instant());
        reservation.setCheckedOutBy(operator);
        auditService.record(actor, "CHECK_OUT_RESERVATION", "RESERVATION", reservation.getId(),
                reservation.getEquipment().getAssetCode() + " 已领用");
        return toView(reservation);
    }

    @Transactional
    public ReservationView markNoShow(Long id, String actor) {
        Reservation reservation = lockReservation(id);
        if (reservation.getStatus() != ReservationStatus.APPROVED) {
            throw BusinessException.conflict("INVALID_STATE", "只有已批准的预约可以标记失约");
        }
        LocalDateTime now = LocalDateTime.now(clock);
        LocalDateTime deadline = reservation.getStartTime().plusMinutes(ReservationPolicy.CHECK_IN_GRACE_MINUTES);
        if (!now.isAfter(deadline)) {
            throw BusinessException.conflict("GRACE_PERIOD_ACTIVE", "预约开始后30分钟保留期尚未结束");
        }
        reservation.setStatus(ReservationStatus.EXPIRED);
        auditService.record(actor, "EXPIRE_RESERVATION", "RESERVATION", reservation.getId(),
                reservation.getEquipment().getAssetCode() + " 超时未领用，时段已释放");
        return toView(reservation);
    }

    @Transactional
    public ReservationView returnEquipment(Long id, ReasonRequest request, String actor) {
        Reservation reservation = lockReservation(id);
        if (reservation.getStatus() != ReservationStatus.CHECKED_OUT) {
            throw BusinessException.conflict("INVALID_STATE", "只有使用中的预约可以办理归还");
        }
        User operator = userService.current(actor);
        reservation.setStatus(ReservationStatus.RETURNED);
        reservation.setReturnedAt(clock.instant());
        reservation.setReturnedBy(operator);
        reservation.setReturnNote(clean(request.note()));
        auditService.record(actor, "RETURN_RESERVATION", "RESERVATION", reservation.getId(),
                reservation.getEquipment().getAssetCode() + " 已归还");
        return toView(reservation);
    }

    @Transactional(readOnly = true)
    public List<ReservationView> list(
            String actor,
            ReservationStatus status,
            Long equipmentId,
            LocalDateTime fromTime,
            LocalDateTime toTime
    ) {
        User current = userService.current(actor);
        boolean manager = current.getRoles().contains(Role.EQUIPMENT_ADMIN)
                || current.getRoles().contains(Role.SYSTEM_ADMIN);
        String actorFilter = manager ? null : current.getUsername();
        return reservationRepository.search(actorFilter, status, equipmentId, fromTime, toTime)
                .stream().map(this::toView).toList();
    }

    @Transactional(readOnly = true)
    public DayAvailability dayAvailability(Long equipmentId, LocalDate date) {
        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> BusinessException.notFound("EQUIPMENT_NOT_FOUND", "设备不存在"));
        LocalDateTime dayStart = date.atTime(ReservationPolicy.OPEN_TIME);
        LocalDateTime dayEnd = date.atTime(ReservationPolicy.CLOSE_TIME);
        List<Reservation> booked = reservationRepository.findActiveInWindow(
                equipmentId, dayStart, dayEnd, ReservationPolicy.BLOCKING_STATUSES);
        LocalDateTime now = LocalDateTime.now(clock);
        List<AvailabilitySlot> slots = new ArrayList<>();
        LocalDateTime cursor = dayStart;
        while (cursor.isBefore(dayEnd)) {
            LocalDateTime slotEnd = cursor.plusMinutes(ReservationPolicy.STEP_MINUTES);
            String state;
            if (equipment.getOperationalStatus() != EquipmentStatus.AVAILABLE) {
                state = "UNAVAILABLE";
            } else if (!cursor.isAfter(now)) {
                state = "PAST";
            } else {
                LocalDateTime slotStartFinal = cursor;
                boolean occupied = booked.stream().anyMatch(r -> r.getStartTime().isBefore(slotEnd)
                        && r.getEndTime().isAfter(slotStartFinal));
                state = occupied ? "BOOKED" : "FREE";
            }
            slots.add(new AvailabilitySlot(cursor, slotEnd, state));
            cursor = slotEnd;
        }
        return new DayAvailability(date, slots);
    }

    private Reservation lockReservation(Long id) {
        Reservation pointer = reservationRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("RESERVATION_NOT_FOUND", "预约记录不存在"));
        // Preserve a global lock order: equipment row first, reservation row second.
        equipmentRepository.findByIdForUpdate(pointer.getEquipment().getId())
                .orElseThrow(() -> BusinessException.notFound("EQUIPMENT_NOT_FOUND", "设备不存在"));
        return reservationRepository.findByIdForUpdate(id)
                .orElseThrow(() -> BusinessException.notFound("RESERVATION_NOT_FOUND", "预约记录不存在"));
    }

    private static void validateRequestedWindow(
            LocalDateTime start,
            LocalDateTime end,
            LocalDateTime now,
            int maxDurationMinutes
    ) {
        if (!end.isAfter(start)) {
            throw BusinessException.badRequest("INVALID_TIME_RANGE", "结束时间必须晚于开始时间");
        }
        if (!start.isAfter(now)) {
            throw BusinessException.badRequest("START_IN_PAST", "开始时间必须晚于当前时间");
        }
        if (start.getSecond() != 0 || start.getNano() != 0 || end.getSecond() != 0 || end.getNano() != 0
                || start.getMinute() % ReservationPolicy.STEP_MINUTES != 0
                || end.getMinute() % ReservationPolicy.STEP_MINUTES != 0) {
            throw BusinessException.badRequest("TIME_STEP", "预约时间须以30分钟为单位");
        }
        long minutes = ChronoUnit.MINUTES.between(start, end);
        if (minutes < ReservationPolicy.MIN_DURATION_MINUTES || minutes > maxDurationMinutes) {
            throw BusinessException.badRequest("DURATION_LIMIT",
                    "单次预约时长须在" + ReservationPolicy.MIN_DURATION_MINUTES + "至" + maxDurationMinutes + "分钟之间");
        }
        if (!start.toLocalDate().equals(end.toLocalDate())
                || start.toLocalTime().isBefore(ReservationPolicy.OPEN_TIME)
                || end.toLocalTime().isAfter(ReservationPolicy.CLOSE_TIME)) {
            throw BusinessException.badRequest("OPENING_HOURS", "预约须在同一天08:00至22:00开放时段内");
        }
        if (start.isAfter(now.plusDays(ReservationPolicy.ADVANCE_DAYS))) {
            throw BusinessException.badRequest("ADVANCE_LIMIT", "最多只能预约未来14天内的时段");
        }
    }

    public ReservationView toView(Reservation reservation) {
        Instant now = clock.instant();
        boolean overdue = reservation.getStatus() == ReservationStatus.CHECKED_OUT
                && reservation.getEndTime().atZone(clock.getZone()).toInstant().isBefore(now);
        User reviewer = reservation.getReviewer();
        User checkedOutBy = reservation.getCheckedOutBy();
        User returnedBy = reservation.getReturnedBy();
        return new ReservationView(
                reservation.getId(),
                reservation.getStatus(),
                reservation.getEquipment().getId(),
                reservation.getEquipment().getAssetCode(),
                reservation.getEquipment().getName(),
                reservation.getEquipment().getCategory().getName(),
                reservation.getEquipment().getLocation(),
                reservation.getApplicant().getId(),
                reservation.getApplicant().getDisplayName(),
                reservation.getApplicant().getUsername(),
                reservation.getStartTime(),
                reservation.getEndTime(),
                reservation.getPurpose(),
                reviewer == null ? null : reviewer.getDisplayName(),
                reservation.getReviewedAt(),
                reservation.getDecisionNote(),
                reservation.getCheckedOutAt(),
                checkedOutBy == null ? null : checkedOutBy.getDisplayName(),
                reservation.getReturnedAt(),
                returnedBy == null ? null : returnedBy.getDisplayName(),
                reservation.getCancellationReason(),
                reservation.getReturnNote(),
                overdue,
                reservation.getEquipment().getMaxDurationMinutes()
        );
    }

    private static String clean(String value) {
        return value == null ? "" : value.trim();
    }
}
