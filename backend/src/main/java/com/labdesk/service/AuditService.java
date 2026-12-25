package com.labdesk.service;

import com.labdesk.domain.AuditLog;
import com.labdesk.repository.AuditLogRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditService {
    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional
    public void record(String actor, String action, String entityType, Long entityId, String detail) {
        AuditLog log = new AuditLog();
        log.setActorUsername(actor == null ? "system" : actor);
        log.setAction(action);
        log.setEntityType(entityType);
        log.setEntityId(entityId);
        log.setDetail(detail.length() > 800 ? detail.substring(0, 800) : detail);
        auditLogRepository.save(log);
    }
}
