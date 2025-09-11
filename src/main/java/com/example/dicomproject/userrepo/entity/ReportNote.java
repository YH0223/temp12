package com.example.dicomproject.userrepo.entity;


import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "pacs_report_note", uniqueConstraints = @UniqueConstraint(name = "uk_report_study", columnNames = "study_key"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ReportNote {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "study_key", nullable = false)
    private Long studyKey;

    @Lob
    private String findings;

    @Lob
    private String impression;

    @Column(nullable = false)
    private String author; // username

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        var now = Instant.now();
        createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
    }
}