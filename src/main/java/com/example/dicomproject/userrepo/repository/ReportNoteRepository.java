package com.example.dicomproject.userrepo.repository;

import com.example.dicomproject.userrepo.entity.ReportNote;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ReportNoteRepository extends JpaRepository<ReportNote, Long> {
    Optional<ReportNote> findByStudyKey(Long studyKey);
    boolean existsByStudyKey(Long studyKey);
}
