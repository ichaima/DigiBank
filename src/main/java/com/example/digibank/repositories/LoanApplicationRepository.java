package com.example.digibank.repositories;

import com.example.digibank.models.LoanApplication;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface LoanApplicationRepository extends JpaRepository<LoanApplication, Long> {
    Optional<LoanApplication> findTopByUserIdOrderByIdDesc(String userId);
    Optional<LoanApplication> findTopByUserIdAndStatusOrderByIdDesc(String userId, String status);
    Optional<LoanApplication> findTopByUserIdAndStatusOrderBySubmissionDateDesc(String userId, String status);
    List<LoanApplication> findByUserIdAndStatus(String userId, String status);
    List<LoanApplication> findByUserIdOrderBySubmissionDateDesc(String userId);
    List<LoanApplication> findByUserIdAndStatusOrderBySubmissionDateDesc(String userId, String status);

}