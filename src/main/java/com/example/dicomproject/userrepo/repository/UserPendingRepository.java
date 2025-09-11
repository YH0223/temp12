package com.example.dicomproject.userrepo.repository;

import com.example.dicomproject.userrepo.entity.UserPending;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserPendingRepository extends JpaRepository<UserPending, Long> {
    boolean existsByUsername(String username);
    Optional<UserPending> findByUsername(String username);
}