package com.labdesk;

import com.labdesk.common.BusinessException;
import com.labdesk.domain.Category;
import com.labdesk.domain.Equipment;
import com.labdesk.domain.EquipmentStatus;
import com.labdesk.domain.Role;
import com.labdesk.domain.User;
import com.labdesk.dto.Dtos.ReservationCreateRequest;
import com.labdesk.repository.AuditLogRepository;
import com.labdesk.repository.CategoryRepository;
import com.labdesk.repository.EquipmentRepository;
import com.labdesk.repository.ReservationRepository;
import com.labdesk.repository.UserRepository;
import com.labdesk.repository.WorkOrderRepository;
import com.labdesk.service.ReservationService;
import com.labdesk.support.MutableClock;
import com.labdesk.support.TestClockConfig;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@Import(TestClockConfig.class)
class ReservationConcurrencyIntegrationTest {
    @Autowired ReservationService reservationService;
    @Autowired UserRepository userRepository;
    @Autowired CategoryRepository categoryRepository;
    @Autowired EquipmentRepository equipmentRepository;
    @Autowired ReservationRepository reservationRepository;
    @Autowired WorkOrderRepository workOrderRepository;
    @Autowired AuditLogRepository auditLogRepository;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired MutableClock clock;

    private ExecutorService executor;
    private User applicant;
    private Equipment equipment;

    @BeforeEach
    void setUp() {
        cleanDatabase();
        clock.set(LocalDateTime.of(2026, 12, 24, 9, 0));
        applicant = new User();
        applicant.setUsername("concurrent-user");
        applicant.setPasswordHash(passwordEncoder.encode("Concurrent@2026"));
        applicant.setDisplayName("并发测试用户");
        applicant.setRoles(Set.of(Role.USER));
        applicant = userRepository.save(applicant);

        Category category = new Category();
        category.setName("并发测试分类");
        category = categoryRepository.save(category);

        equipment = new Equipment();
        equipment.setAssetCode("CONCURRENT-01");
        equipment.setName("并发测试示波器");
        equipment.setCategory(category);
        equipment.setBrandModel("TEST-MODEL");
        equipment.setLocation("测试实验室");
        equipment.setOperationalStatus(EquipmentStatus.AVAILABLE);
        equipment.setMaxDurationMinutes(120);
        equipment = equipmentRepository.save(equipment);
    }

    @AfterEach
    void tearDown() {
        if (executor != null) {
            executor.shutdownNow();
        }
    }

    @Test
    void twelveSimultaneousOverlappingRequestsCreateExactlyOneReservationWithoutPoolDeadlock() throws Exception {
        int competitors = 12;
        executor = Executors.newFixedThreadPool(competitors);
        CountDownLatch ready = new CountDownLatch(competitors);
        CountDownLatch start = new CountDownLatch(1);
        LocalDateTime startTime = LocalDateTime.of(2026, 12, 24, 10, 0);
        LocalDateTime endTime = LocalDateTime.of(2026, 12, 24, 11, 0);
        List<Future<String>> futures = new ArrayList<>();

        for (int index = 0; index < competitors; index++) {
            futures.add(executor.submit(() -> {
                ready.countDown();
                start.await(5, TimeUnit.SECONDS);
                try {
                    reservationService.create(applicant.getUsername(),
                            new ReservationCreateRequest(equipment.getId(), startTime, endTime, "并发时段占用测试"));
                    return "SUCCESS";
                } catch (BusinessException ex) {
                    return ex.getCode();
                }
            }));
        }

        assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
        start.countDown();
        List<String> outcomes = new ArrayList<>();
        for (Future<String> future : futures) {
            outcomes.add(future.get(20, TimeUnit.SECONDS));
        }

        assertThat(outcomes).containsOnlyOnce("SUCCESS");
        assertThat(outcomes.stream().filter("TIME_CONFLICT"::equals).count()).isEqualTo(competitors - 1L);
        assertThat(reservationRepository.count()).isEqualTo(1);
    }

    private void cleanDatabase() {
        workOrderRepository.deleteAll();
        reservationRepository.deleteAll();
        equipmentRepository.deleteAll();
        categoryRepository.deleteAll();
        auditLogRepository.deleteAll();
        userRepository.deleteAll();
    }
}
