package com.labdesk;

import com.labdesk.domain.Role;
import com.labdesk.domain.User;
import com.labdesk.repository.AuditLogRepository;
import com.labdesk.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class SecurityIntegrationTest {
    @LocalServerPort int port;
    @Autowired UserRepository userRepository;
    @Autowired AuditLogRepository auditLogRepository;
    @Autowired PasswordEncoder passwordEncoder;

    private final HttpClient client = HttpClient.newHttpClient();

    @BeforeEach
    void setUp() {
        auditLogRepository.deleteAll();
        userRepository.deleteAll();
        saveUser("security-admin", "Security@2026", Role.SYSTEM_ADMIN);
        saveUser("security-manager", "Security@2026", Role.EQUIPMENT_ADMIN);
        saveUser("security-student", "Security@2026", Role.USER);
    }

    @Test
    void unauthenticatedRequestsAreRejectedWithUniformJson() throws Exception {
        HttpResponse<String> response = request("GET", "/api/equipments", null, null);
        assertThat(response.statusCode()).isEqualTo(401);
        assertThat(response.body()).contains("\"success\":false", "\"code\":\"UNAUTHORIZED\"");
    }

    @Test
    void studentCannotUseManagementOrSystemAdministrationEndpoints() throws Exception {
        String studentToken = login("security-student");
        String equipmentBody = """
                {"assetCode":"ILLEGAL-01","name":"越权设备","categoryId":1,"brandModel":"X",
                 "location":"测试室","description":"","maxDurationMinutes":60}
                """;
        assertThat(request("POST", "/api/equipments", equipmentBody, studentToken).statusCode()).isEqualTo(403);
        assertThat(request("GET", "/api/admin/users", null, studentToken).statusCode()).isEqualTo(403);
        assertThat(request("GET", "/api/reservations", null, studentToken).statusCode()).isEqualTo(200);
    }

    @Test
    void equipmentManagerCanEnterManagementAreaButNotUserAdministration() throws Exception {
        String managerToken = login("security-manager");
        assertThat(request("GET", "/api/reservations", null, managerToken).statusCode()).isEqualTo(200);
        assertThat(request("GET", "/api/admin/users", null, managerToken).statusCode()).isEqualTo(403);
        assertThat(request("GET", "/api/admin/audit-logs", null, managerToken).statusCode()).isEqualTo(403);
    }

    @Test
    void systemAdministratorCanReadAccountsAndAuditLogs() throws Exception {
        String adminToken = login("security-admin");
        HttpResponse<String> users = request("GET", "/api/admin/users", null, adminToken);
        assertThat(users.statusCode()).isEqualTo(200);
        assertThat(users.body()).contains("security-student", "security-manager");
        HttpResponse<String> logs = request("GET", "/api/admin/audit-logs?page=0&size=20", null, adminToken);
        assertThat(logs.statusCode()).isEqualTo(200);
        assertThat(logs.body()).contains("LOGIN", "security-admin");
    }

    private String login(String username) throws Exception {
        String body = "{\"username\":\"" + username + "\",\"password\":\"Security@2026\"}";
        HttpResponse<String> response = request("POST", "/api/auth/login", body, null);
        assertThat(response.statusCode()).isEqualTo(200);
        Matcher matcher = Pattern.compile("\"token\":\"([^\"]+)\"").matcher(response.body());
        assertThat(matcher.find()).isTrue();
        return matcher.group(1);
    }

    private HttpResponse<String> request(String method, String path, String body, String token) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .header("Accept", "application/json");
        if (token != null) {
            builder.header("Authorization", "Bearer " + token);
        }
        if (body != null) {
            builder.header("Content-Type", "application/json");
            builder.method(method, HttpRequest.BodyPublishers.ofString(body));
        } else {
            builder.method(method, HttpRequest.BodyPublishers.noBody());
        }
        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private void saveUser(String username, String rawPassword, Role role) {
        User user = new User();
        user.setUsername(username);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setDisplayName(username);
        user.setRoles(Set.of(role));
        user.setEnabled(true);
        userRepository.save(user);
    }
}
