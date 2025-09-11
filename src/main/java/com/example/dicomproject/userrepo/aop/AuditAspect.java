// com.example.dicomproject.userrepo.aop.AuditAspect
package com.example.dicomproject.userrepo.aop;

import com.example.dicomproject.auth.JwtService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;              // ★ 추가
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.*;
import org.aspectj.lang.reflect.MethodSignature;
import org.slf4j.MDC;
import org.springframework.expression.Expression;
import org.springframework.expression.spel.standard.SpelExpressionParser;
import org.springframework.expression.spel.support.StandardEvaluationContext;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.*;

import jakarta.servlet.http.HttpServletRequest;

@Aspect
@Component
@RequiredArgsConstructor
@Slf4j                                         // ★ 추가
public class AuditAspect {

    private final AuditClient auditClient;
    private final SpelExpressionParser parser = new SpelExpressionParser();
    private final JwtService jwtService;
    @Around("@annotation(audited)")
    public Object around(ProceedingJoinPoint pjp, Audited audited) throws Throwable {
        long start = System.currentTimeMillis();

        // --- 요청 컨텍스트 수집 ---
        String requestId = MDC.get("requestId");
        String clientIp  = MDC.get("clientIp");
        String userAgent = MDC.get("userAgent");

        HttpServletRequest req = currentRequestOrNull();
        if (req != null) {
            if (clientIp == null)  clientIp  = extractClientIp(req);
            if (userAgent == null) userAgent = req.getHeader("User-Agent");
        }

        // --- 사용자 정보 ---
        String username = resolveUsername(req);



        // --- 리소스 ID: SpEL ---
        String resourceId = evalSpelForMethodArgs(pjp, audited.resourceIdExpression());

        boolean success = false;
        try {
            Object ret = pjp.proceed();
            success = true;
            return ret;
        } finally {
            int latencyMs = (int) (System.currentTimeMillis() - start);

            // ★★ 감사로그는 절대 본 요청을 망치지 않도록 try/catch로 보호 ★★
            try {
                auditClient.log(
                        username,
                        audited.action(),
                        audited.resourceType(),
                        resourceId,
                        success,
                        requestId,
                        clientIp,
                        userAgent,
                        latencyMs
                );
            } catch (Exception e) {
                // 커밋 단계 예외(제약 위반 등) 포함해 모두 무시, 로그만 남김
                log.warn("Audit logging failed (ignored): {}", e.toString());
            }
        }
    }

    private HttpServletRequest currentRequestOrNull() {
        RequestAttributes attrs = RequestContextHolder.getRequestAttributes();
        if (attrs instanceof ServletRequestAttributes sra) {
            return sra.getRequest();
        }
        return null;
    }

    private String extractClientIp(HttpServletRequest req) {
        String xff = req.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return req.getRemoteAddr();
    }

    // ★ SpEL 실패를 조용히 null로
    private String evalSpelForMethodArgs(ProceedingJoinPoint pjp, String expression) {
        if (expression == null || expression.isBlank()) return null;

        try {
            StandardEvaluationContext ctx = new StandardEvaluationContext();
            Object[] args = pjp.getArgs();
            String[] names = ((MethodSignature) pjp.getSignature()).getParameterNames();
            if (names != null) {
                for (int i = 0; i < names.length; i++) {
                    ctx.setVariable(names[i], args[i]); // #paramName
                }
            }
            Expression exp = parser.parseExpression(expression);
            Object val = exp.getValue(ctx);
            return val != null ? val.toString() : null;
        } catch (Exception ex) {
            log.debug("SpEL eval failed for [{}]: {}", expression, ex.toString());
            return null;
        }


    }


    private String resolveUsername(HttpServletRequest req) {
        // 1) SecurityContext 우선
        var ctx = SecurityContextHolder.getContext();
        if (ctx != null) {
            var auth = ctx.getAuthentication();
            if (auth != null && !(auth instanceof org.springframework.security.authentication.AnonymousAuthenticationToken)) {
                // getName()은 UserDetails.username로 매핑
                return auth.getName();
            }
        }

        // 2) Authorization 헤더에서 Bearer 토큰 파싱 → JwtService.getSubject()
        if (req != null) {
            String authHeader = req.getHeader("Authorization");
            if (authHeader != null && authHeader.startsWith("Bearer ")) {
                String token = authHeader.substring(7);
                try {
                    if (jwtService.isValid(token)) {
                        return jwtService.getSubject(token); // = username
                    }
                } catch (io.jsonwebtoken.JwtException e) {
                    log.debug("JWT parse failed in AuditAspect: {}", e.toString());
                }
            }
        }
        return null; // 익명
    }

}
