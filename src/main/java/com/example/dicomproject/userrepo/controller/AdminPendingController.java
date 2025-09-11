package com.example.dicomproject.userrepo.controller;

import com.example.dicomproject.userrepo.repository.UserPendingRepository;
import com.example.dicomproject.userrepo.service.PendingApprovalService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/pending")
@RequiredArgsConstructor
public class AdminPendingController {

    private final PendingApprovalService service;
    private final UserPendingRepository pendingRepo;

    // admin만 접근
    @GetMapping
    @PreAuthorize("authentication.name == 'admin'")
    public Page<Map<String, Object>> list(@RequestParam(defaultValue="0") int page,
                                          @RequestParam(defaultValue="20") int size) {
        return service.list(page, size)
                .map(p -> Map.of(
                        "id", p.getId(),
                        "username", p.getUsername(),
                        "displayName", p.getDisplayName(),
                        "requestedAt", p.getRequestedAt().toInstant()
                ));
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("authentication.name == 'admin'")
    public ResponseEntity<?> approve(@PathVariable Long id) {
        service.approve(id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("authentication.name == 'admin'")
    public ResponseEntity<?> reject(@PathVariable Long id) {
        service.reject(id);
        return ResponseEntity.noContent().build();
    }
}
