package com.example.dicomproject.userrepo.dto;

public record DeactivateRequest(
        String currentPassword
) {}