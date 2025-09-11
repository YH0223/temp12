package com.example.dicomproject.userrepo.aop;

import com.example.dicomproject.auth.JwtService;
import com.example.dicomproject.userrepo.dto.AuditLogDto;
import com.example.dicomproject.userrepo.entity.AuditLog;
import com.example.dicomproject.userrepo.enums.AuditAction;
import com.example.dicomproject.userrepo.enums.AuditResult;
import com.example.dicomproject.userrepo.enums.ResourceType;
import com.example.dicomproject.userrepo.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.slf4j.MDC;

import java.time.Instant;
import java.time.LocalDateTime;



@Component
@RequiredArgsConstructor
public class AuditClient {

    private final AuditLogRepository auditLogRepository;
    private final JwtService jwtService;
    /**
     * 공통 로깅 메서드: Aspect에서 호출
     * REQUIRES_NEW: 본 트랜잭션과 분리해 감사로그는 가능하면 남기기
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void log(
            String username,
            AuditAction action,
            ResourceType resourceType,
            String resourceId,
            boolean success,
            String requestId,
            String clientIp,
            String userAgent,
            int latencyMs
    ) {
        // MDC에서 보강
        String httpMethod = safe(MDC.get("httpMethod"));
        String httpPath   = safe(MDC.get("httpPath"));


// 이제 익명이면 null로 남고, 실제 사용자면 username 세팅됨

        AuditLog log = new AuditLog();
        log.setEventTime(LocalDateTime.now());
        log.setUserId(null); // 필요하면 채우세요
        log.setUsername(username);
        log.setAction(action != null ? AuditAction.valueOf(action.name()) : null);
        log.setResourceType(resourceType != null ? ResourceType.valueOf(resourceType.name()) : null);
        log.setResourceId(resourceId);
        log.setResult(AuditResult.valueOf(success ? "SUCCESS" : "FAILURE"));
        log.setHttpMethod(httpMethod);
        log.setHttpPath(httpPath);
        log.setClientIp(safe(clientIp));
        log.setUserAgent(safe(userAgent));
        log.setRequestId(safe(requestId));
        log.setCorrelationId(safe(requestId)); // 동일값 재사용
        log.setLatencyMs(latencyMs);
        log.setDetail(null);                   // 필요 시 예외/추가정보
        log.setServiceName("dicomrepo");

        try {
            auditLogRepository.save(log);      // ★ 엔티티 저장
        } catch (Exception ignore) {
            // 감사로그 실패로 본요청 막지 않음. 필요시 warn 로그만.
        }
    }

    private String safe(String s) {
        return (s == null || s.isBlank()) ? null : s;
    }
}