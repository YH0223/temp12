package com.example.dicomproject.userrepo.dto;

import java.time.Instant;

public record ReportNoteDto(
        Long id,
        Long studyKey,
        String findings,
        String impression,
        String author,
        Instant createdAt,
        Instant updatedAt
) {}