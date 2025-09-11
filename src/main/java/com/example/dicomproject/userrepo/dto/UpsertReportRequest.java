package com.example.dicomproject.userrepo.dto;

public record UpsertReportRequest(
        String findings,
        String impression
) {}