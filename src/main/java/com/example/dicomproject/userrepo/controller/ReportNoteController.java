package com.example.dicomproject.userrepo.controller;


import com.example.dicomproject.userrepo.dto.ReportNoteDto;
import com.example.dicomproject.userrepo.dto.UpsertReportRequest;
import com.example.dicomproject.userrepo.service.ReportNoteService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/reports")
@RequiredArgsConstructor
public class ReportNoteController {

    private final ReportNoteService service;

    // 조회: 인증 필요(읽기 공개로 바꾸려면 Security에서 permitAll, 필터 스킵)
    @GetMapping("/{studyKey}")
    @PreAuthorize("isAuthenticated()")
    public ReportNoteDto get(@PathVariable Long studyKey) {
        var dto = service.getByStudyKey(studyKey);
        return dto; // 없으면 null 반환(프론트에서 빈 폼 보여주기)
    }

    // 생성/수정(Upsert): 인증 필요
    @PutMapping("/{studyKey}")
    @PreAuthorize("isAuthenticated()")
    public ReportNoteDto upsert(@PathVariable Long studyKey,
                                @RequestBody UpsertReportRequest req,
                                Authentication authentication) {
        String username = authentication.getName(); // JwtAuthFilter에서 넣은 principal
        return service.upsert(studyKey, req.findings(), req.impression(), username);
    }
}
