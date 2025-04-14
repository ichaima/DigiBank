package com.example.digibank.repositories;

import com.example.digibank.models.LoanApplication;
import com.example.digibank.models.UserSession;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface LoanApplicationRepository extends JpaRepository<LoanApplication, Long> {
    List<LoanApplication> findByUserId(String userId);

    Optional<UserSession> findTopByUserIdOrderBySubmissionDateDesc(String userId);
}