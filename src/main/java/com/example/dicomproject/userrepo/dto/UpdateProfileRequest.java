package com.example.dicomproject.userrepo.dto;

public record UpdateProfileRequest(
        String displayName,
        String currentPassword
) {}

