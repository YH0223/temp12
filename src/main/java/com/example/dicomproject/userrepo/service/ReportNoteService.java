package com.example.dicomproject.userrepo.service;


import com.example.dicomproject.userrepo.dto.ReportNoteDto;
import com.example.dicomproject.userrepo.entity.ReportNote;
import com.example.dicomproject.userrepo.repository.ReportNoteRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ReportNoteService {

    private final ReportNoteRepository repository;

    @Transactional(readOnly = true)
    public ReportNoteDto getByStudyKey(Long studyKey) {
        return repository.findByStudyKey(studyKey)
                .map(this::toDto)
                .orElse(null);
    }

    @Transactional
    public ReportNoteDto upsert(Long studyKey, String findings, String impression, String username) {
        var note = repository.findByStudyKey(studyKey)
                .orElseGet(() -> ReportNote.builder()
                        .studyKey(studyKey)
                        .author(username)
                        .build());

        note.setFindings(findings);
        note.setImpression(impression);
        // author는 최초 작성자 유지. 필요 시 수정자 필드 별도 도입 가능.

        var saved = repository.save(note);
        return toDto(saved);
    }

    private ReportNoteDto toDto(ReportNote n) {
        return new ReportNoteDto(
                n.getId(),
                n.getStudyKey(),
                n.getFindings(),
                n.getImpression(),
                n.getAuthor(),
                n.getCreatedAt(),
                n.getUpdatedAt()
        );
    }
}

