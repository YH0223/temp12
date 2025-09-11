package com.example.dicomproject.userrepo.service;

import com.example.dicomproject.userrepo.entity.Role;
import com.example.dicomproject.userrepo.entity.UserAccount;
import com.example.dicomproject.userrepo.entity.UserPending;
import com.example.dicomproject.userrepo.repository.RoleRepository;
import com.example.dicomproject.userrepo.repository.UserPendingRepository;
import com.example.dicomproject.userrepo.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class PendingApprovalService {
    private final UserPendingRepository pendingRepo;
    private final UserRepository userRepo;

    @Transactional(readOnly = true)
    public Page<UserPending> list(int page, int size) {
        return pendingRepo.findAll(PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "id")));
    }

    @Transactional
    public void approve(Long pendingId) {
        UserPending p = pendingRepo.findById(pendingId).orElseThrow();

        // admin 이름으로 일반 사용자 생성 방지 (이중확인)
        if ("admin".equalsIgnoreCase(p.getUsername())) {
            throw new IllegalStateException("reserved_username");
        }

        // 레이스 대비 최종 확인
        if (userRepo.existsByUsername(p.getUsername())) {
            pendingRepo.delete(p); // 이미 존재하면 pending만 정리
            return;
        }

        UserAccount user = new UserAccount();
        user.setUsername(p.getUsername());
        user.setPasswordHash(p.getPasswordHash()); // 가입 시 제출한 해시 그대로
        user.setDisplayName(p.getDisplayName());
        user.setEnabled(true);
        // status 필드가 있다면 ACTIVE로 설정

        userRepo.save(user);
        pendingRepo.delete(p);
    }

    @Transactional
    public void reject(Long pendingId) {
        pendingRepo.deleteById(pendingId);
    }
}
