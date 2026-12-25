package com.labdesk.service;

import com.labdesk.domain.ReservationStatus;

import java.time.LocalTime;
import java.util.EnumSet;
import java.util.Set;

public final class ReservationPolicy {
    public static final LocalTime OPEN_TIME = LocalTime.of(8, 0);
    public static final LocalTime CLOSE_TIME = LocalTime.of(22, 0);
    public static final int STEP_MINUTES = 30;
    public static final int MIN_DURATION_MINUTES = 30;
    public static final int MAX_DURATION_MINUTES = 240;
    public static final int ADVANCE_DAYS = 14;
    public static final int CHECK_IN_EARLY_MINUTES = 15;
    public static final int CHECK_IN_GRACE_MINUTES = 30;

    public static final Set<ReservationStatus> BLOCKING_STATUSES = EnumSet.of(
            ReservationStatus.PENDING,
            ReservationStatus.APPROVED,
            ReservationStatus.CHECKED_OUT
    );

    private ReservationPolicy() {
    }
}
