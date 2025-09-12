package com.example.dicomproject.userrepo.dto;


public record ChangePasswordRequest(
        String currentPassword,
        String newPassword
) {}
