package com.example.digibank.repositories;

import com.example.digibank.models.LoanApplication;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;
import java.util.Map;

public interface LoanApplicationRepository extends JpaRepository<LoanApplication, Long> {
    Optional<LoanApplication> findTopByUserIdOrderByIdDesc(String userId);
    Optional<LoanApplication> findTopByUserIdAndStatusOrderByIdDesc(String userId, String status);
    Optional<LoanApplication> findTopByUserIdAndStatusOrderBySubmissionDateDesc(String userId, String status);
    List<LoanApplication> findByUserIdAndStatus(String userId, String status);
    List<LoanApplication> findByUserIdOrderBySubmissionDateDesc(String userId);
    List<LoanApplication> findByUserIdAndStatusOrderBySubmissionDateDesc(String userId, String status);
    @Query("SELECT la FROM LoanApplication la WHERE la.status = :status")
    List<LoanApplication> findByStatus(@Param("status") String status, Sort sort);
    @Query("SELECT la FROM LoanApplication la WHERE la.status IN :statuses")
    List<LoanApplication> findByStatusIn(@Param("statuses") List<String> statuses, Sort sort);
    List<LoanApplication> findByUserIdAndStatusNotOrderBySubmissionDateDesc(String userId, String status);
    @Query("SELECT la FROM LoanApplication la WHERE la.userId = :userId AND la.status IN :statuses")
    List<LoanApplication> findByUserIdAndStatusIn(@Param("userId") String userId, @Param("statuses") List<String> statuses, Sort sort);
    long countByStatus(String status);

    @Query("SELECT la.status AS status, COUNT(la) AS count FROM LoanApplication la GROUP BY la.status")
    List<Object[]> countByStatusGroupedRaw();

    default Map<String, Long> countByStatusGrouped() {
        return countByStatusGroupedRaw().stream()
            .collect(Collectors.toMap(
                row -> (String) row[0],
                row -> (Long) row[1]
            ));
    }
    List<LoanApplication> findByUserIdAndStatusIn(String userId, List<String> statuses);

}