package com.example.dicomproject.auth; // 권장: 소문자 패키지

import com.example.dicomproject.userrepo.dto.*;
import com.example.dicomproject.userrepo.entity.RefreshToken;
import com.example.dicomproject.userrepo.entity.Role;
import com.example.dicomproject.userrepo.entity.UserAccount;
import com.example.dicomproject.userrepo.entity.UserPending;
import com.example.dicomproject.userrepo.repository.RefreshTokenRepository;
import com.example.dicomproject.userrepo.repository.RoleRepository;
import com.example.dicomproject.userrepo.repository.UserPendingRepository;
import com.example.dicomproject.userrepo.repository.UserRepository;
import com.example.dicomproject.auth.JwtService;
import com.example.dicomproject.auth.TokenStore;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.Set;
@Slf4j
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenStore tokenStore;
    private final JwtService jwt;
    private final UserPendingRepository userPendingRepository;

    // 회원가입
    @PostMapping("/signup")
    @Transactional(transactionManager = "mariaTx")
    public ResponseEntity<?> signup(@RequestBody SignupRequest req) {
        System.out.println("📥 Signup request: " + req);

        // admin 아이디는 예약어로 차단 (대소문자 무시)
        if ("admin".equalsIgnoreCase(req.username())) {
            return ResponseEntity.badRequest().body(Map.of("error", "reserved_username"));
        }

        // users / pending 중복 검사
        if (userRepository.existsByUsername(req.username())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Username already exists"));
        }
        if (userPendingRepository.existsByUsername(req.username())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Already requested"));
        }

        // pending에 비번 해시까지 저장
        UserPending p = new UserPending();
        p.setUsername(req.username());
        p.setPasswordHash(passwordEncoder.encode(req.password()));
        p.setDisplayName(req.displayName());
        userPendingRepository.save(p);

        return ResponseEntity.status(202).body(Map.of(
                "message", "pending approval",
                "username", req.username()
        ));
    }

    // 로그인 → 액세스/리프레시 발급
    @PostMapping("/login")
    @Transactional(transactionManager = "mariaTx")
    public ResponseEntity<?> login(@RequestBody LoginRequest req) {
        var user = userRepository.findWithRolesByUsername(req.username()).orElse(null);

        if (user == null || !user.isEnabled()
                || !passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            return ResponseEntity.status(401).body(Map.of("error", "Invalid credentials"));
        }

        var claims = Map.<String,Object>of(
                "roles", user.getRoles().stream().map(Role::getName).toList()
        );
        String access  = jwt.generateAccessToken(user.getUsername(), claims);
        String refresh = jwt.generateRefreshToken(user.getUsername());

        // refresh 저장
        refreshTokenRepository.deleteByUser(user);
        RefreshToken rt = new RefreshToken();
        rt.setUser(user);
        rt.setToken(refresh);
        rt.setExpiresAt(LocalDateTime.now().plusDays(14));
        refreshTokenRepository.save(rt);

        long accessExpSec = jwt.getExpiresInSec(access);
        long refreshExpSec = jwt.getExpiresInSec(refresh); // JwtService 에 추가 구현 필요

        AuthResponse body = new AuthResponse(
                access, refresh, "Bearer", accessExpSec,
                user.getUsername(), user.getDisplayName()
        );

        return ResponseEntity.ok()
                .header("X-Access-Token-Expires-In", String.valueOf(accessExpSec))
                .header("X-Refresh-Token-Expires-In", String.valueOf(refreshExpSec))
                .body(body);
    }

    // 리프레시 → 새 액세스(+선택: 새 리프레시)
    @PostMapping("/refresh")
    @Transactional(transactionManager = "mariaTx")
    public ResponseEntity<?> refresh(@RequestBody RefreshRequest req) {
        var saved = refreshTokenRepository.findByToken(req.refreshToken()).orElse(null);
        if (saved == null || saved.getExpiresAt().isBefore(LocalDateTime.now())) {
            return ResponseEntity.status(401).body(Map.of("error", "Invalid/expired refresh token"));
        }

        String username;
        try {
            username = jwt.getSubject(req.refreshToken());
        } catch (Exception e) {
            return ResponseEntity.status(401).body(Map.of("error", "Invalid token signature"));
        }

        var user = userRepository.findWithRolesByUsername(username).orElse(null);
        if (user == null || !user.isEnabled()) {
            return ResponseEntity.status(401).body(Map.of("error", "User not found/disabled"));
        }

        var claims = Map.<String,Object>of(
                "roles", user.getRoles().stream().map(Role::getName).toList()
        );
        String newAccess = jwt.generateAccessToken(user.getUsername(), claims);

        // 순환 발급 정책: 리프레시도 갱신
        String newRefresh = jwt.generateRefreshToken(user.getUsername());
        saved.setToken(newRefresh);
        saved.setExpiresAt(LocalDateTime.now().plusDays(14));

        long expiresInSec = jwt.getAccessExpiresInSec(newAccess); // ← 또는 jwt.getAccessExpiresInSec(newAccess)

        return ResponseEntity.ok(new AuthResponse(
                newAccess, newRefresh, "Bearer", expiresInSec,
                user.getUsername(), user.getDisplayName()
        ));
    }

    // 로그아웃: Access 토큰 JTI 블랙리스트 등록
    @PostMapping("/logout") // ✅ /api/auth/logout (중복 제거)
    public ResponseEntity<?> logout(@RequestHeader(value = "Authorization", required = false) String h) {
        if (h == null || !h.startsWith("Bearer ")) {
            return ResponseEntity.badRequest().body(Map.of("error", "Missing Authorization header"));
        }
        String token = h.substring(7);
        String jti = jwt.getJti(token);

        long secondsLeft = jwt.getAccessExpiresInSec(token); // ← 또는 jwt.getAccessExpiresInSec(token)
        tokenStore.blacklist(jti, Duration.ofSeconds(Math.max(0, secondsLeft)));

        return ResponseEntity.ok(Map.of("message", "logout ok"));
    }

    @PostMapping("/deactivate")
    @Transactional(transactionManager = "mariaTx")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> deactivate(
            Authentication authentication,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestBody DeactivateRequest req
    ) {

        String username = authentication.getName();
        var user = userRepository.findByUsername(username).orElse(null);
        if (user == null) {
            return ResponseEntity.status(404).body(Map.of("error", "not_found"));
        }
        // 👉 여기서 로그 추가
        log.debug("[DEACT] reached, principal={}", authentication.getName());
        log.debug("[DEACT] req.currentPassword null? {}", req.currentPassword() == null);
        log.debug("[DEACT] req.currentPassword null? {}", req.currentPassword());
        log.debug("[DEACT] direct bcr $2A test = {}",
                passwordEncoder.matches("aa34567", "$2a$10$v.kPgz9E6i8U.o4qM/weweFRUCbzNVB1qcABvkeTiYb1hxs9smmU.")
        );

        if (req.currentPassword() == null
                || !passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {

            return ResponseEntity.status(400).body(Map.of("error", "invalid_password"));
        }

        // 1) enabled=false
        user.setEnabled(false);
        userRepository.save(user);

        // 2) 모든 refresh 삭제
        refreshTokenRepository.deleteByUser(user);

        // 3) 현재 access 블랙리스트
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String access = authHeader.substring(7);
            try {
                String jti = jwt.getJti(access);
                long secondsLeft = jwt.getAccessExpiresInSec(access);
                if (jti != null) {
                    tokenStore.blacklist(jti, Duration.ofSeconds(Math.max(0, secondsLeft)));
                }
            } catch (Exception ignored) {}
        }

        return ResponseEntity.ok(Map.of("message", "account deactivated"));
    }


    @PutMapping("/profile")
    @PreAuthorize("isAuthenticated()")
    @Transactional(transactionManager = "mariaTx")
    public ResponseEntity<?> updateProfile(
            Authentication auth,
            @RequestBody UpdateProfileRequest req
    ) {
        // 입력 검증
        if (req == null || (req.displayName() == null && (req.currentPassword() == null || req.currentPassword().isBlank()))) {
            return ResponseEntity.badRequest().body(Map.of("error", "bad_request"));
        }

        String username = auth.getName();
        var user = userRepository.findByUsername(username).orElse(null);
        if (user == null || !user.isEnabled()) {
            return ResponseEntity.status(404).body(Map.of("error", "not_found"));
        }

        // 현재 비밀번호 일치 확인
        if (req.currentPassword() == null || !passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {
            return ResponseEntity.status(400).body(Map.of("error", "invalid_password"));
        }

        // displayName 변경 (null/빈 문자열이면 변경 안 함)
        if (req.displayName() != null) {
            String trimmed = req.displayName().trim();
            if (!trimmed.isEmpty() && !trimmed.equals(user.getDisplayName())) {
                user.setDisplayName(trimmed);
                userRepository.save(user);
            }
        }

        // 프론트는 displayName만 사용하므로 그만 반환
        return ResponseEntity.ok(Map.of(
                "username", user.getUsername(),
                "displayName", user.getDisplayName()
        ));
    }


    // 비밀번호 변경 - 현재 비밀번호 + 새 비밀번호
    @PutMapping("/password")
    @PreAuthorize("isAuthenticated()")
    @Transactional(transactionManager = "mariaTx")
    public ResponseEntity<?> changePassword(
            Authentication auth,
            @RequestBody ChangePasswordRequest req
    ) {
        // 입력 검증
        if (req == null || req.currentPassword() == null || req.newPassword() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "bad_request"));
        }

        String username = auth.getName();
        var user = userRepository.findByUsername(username).orElse(null);
        if (user == null || !user.isEnabled()) {
            return ResponseEntity.status(404).body(Map.of("error", "not_found"));
        }

        // 현재 비밀번호 확인
        if (!passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {
            return ResponseEntity.status(400).body(Map.of("error", "invalid_password"));
        }

        // 새 비밀번호 검증 (길이/동일 여부 등 간단 검증)
        String newPw = req.newPassword().trim();
        if (newPw.length() < 6) {
            return ResponseEntity.status(400).body(Map.of("error", "weak_password"));
        }
        if (passwordEncoder.matches(newPw, user.getPasswordHash())) {
            // 현재와 동일하면 변경 의미 없음
            return ResponseEntity.status(400).body(Map.of("error", "same_password"));
        }

        // 비밀번호 변경
        user.setPasswordHash(passwordEncoder.encode(newPw));
        userRepository.save(user);

        // 보안상: 기존 refresh 토큰 무효화 (강제 재로그인 유도)
        refreshTokenRepository.deleteByUser(user);

        // 선택: 현재 access 토큰 즉시 무효화하려면 Authorization 헤더의 JTI를 블랙리스트 처리하면 됩니다.
        //      (프론트가 즉시 재로그인 UX를 갖췄다면 아래 주석 해제)
    /*
    @RequestHeader(value = "Authorization", required = false) String authHeader
    if (authHeader != null && authHeader.startsWith("Bearer ")) {
        String access = authHeader.substring(7);
        try {
            String jti = jwt.getJti(access);
            long secondsLeft = jwt.getAccessExpiresInSec(access);
            if (jti != null) {
                tokenStore.blacklist(jti, Duration.ofSeconds(Math.max(0, secondsLeft)));
            }
        } catch (Exception ignored) {}
    }
    */

        return ResponseEntity.ok(Map.of("message", "password_changed"));
    }

    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> me(Authentication authentication) {
        String username = authentication.getName();
        var u = userRepository.findByUsername(username).orElse(null);
        if (u == null) return ResponseEntity.status(404).body(Map.of("error", "not_found"));
        return ResponseEntity.ok(Map.of(
                "username", u.getUsername(),
                "displayName", u.getDisplayName(),
                "enabled", u.isEnabled()
        ));
    }
}
