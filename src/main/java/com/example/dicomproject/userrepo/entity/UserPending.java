package com.example.dicomproject.userrepo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.sql.Timestamp;

// com.example.dicomproject.userrepo.entity.UserPending
@Entity
@Getter
@Setter
@Table(name = "pacs_user_pending",
        uniqueConstraints = @UniqueConstraint(name="uk_signup_username", columnNames="username"))
public class UserPending {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable=false, length=100)
    private String username;

    @Column(name="password_hash", nullable=false, length=255)
    private String passwordHash;

    @Column(name="display_name", length=100)
    private String displayName;

    @Column(name="requested_at", nullable=false, updatable=false)
    private Timestamp requestedAt = new Timestamp(System.currentTimeMillis());
    // getter/setter
}