package com.example.digibank.repositories;

import com.example.digibank.config.entities.Report;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Map;
import java.util.stream.Collectors;
import java.util.List;


public interface ReportRepository extends JpaRepository<Report, Long> {
    long countByStatus(String status);

    @Query("SELECT r.status AS status, COUNT(r) AS count FROM Report r GROUP BY r.status")
    List<Object[]> countByStatusGroupedRaw();

    default Map<String, Long> countByStatusGrouped() {
        return countByStatusGroupedRaw().stream()
            .collect(Collectors.toMap(
                row -> (String) row[0],
                row -> (Long) row[1]
            ));
    }

}