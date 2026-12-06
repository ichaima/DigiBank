package com.example.digibank.services;

import com.example.digibank.DTO.StatsDTO;
import com.example.digibank.repositories.UserRepository;
import com.example.digibank.repositories.LoanApplicationRepository;
import com.example.digibank.repositories.ReportRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class StatsService {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private LoanApplicationRepository loanApplicationRepository;

    @Autowired
    private ReportRepository reportRepository;

    public StatsDTO getApplicationStats() {
        StatsDTO stats = new StatsDTO();
        stats.setTotalUsers(userRepository.count());
        stats.setTotalLoanApplications(loanApplicationRepository.count());
        stats.setTotalFeedbackReports(reportRepository.count());

        // Loan Application Statuses
        Map<String, Long> loanStatusesRaw = loanApplicationRepository.countByStatusGrouped();
        Map<String, Long> loanStatuses = loanStatusesRaw.entrySet().stream()
            .collect(Collectors.toMap(
                entry -> entry.getKey().toUpperCase(), // Normalize to uppercase
                Map.Entry::getValue
            ));
        stats.setLoanApplicationStatuses(loanStatuses);
        stats.setPendingLoanApplications(loanStatuses.getOrDefault("UNDER_REVIEW", 0L));

        // Feedback Report Statuses
        Map<String, Long> feedbackStatusesRaw = reportRepository.countByStatusGrouped();
        Map<String, Long> feedbackStatuses = feedbackStatusesRaw.entrySet().stream()
            .collect(Collectors.toMap(
                entry -> entry.getKey().toLowerCase(), // Normalize to lowercase
                Map.Entry::getValue
            ));
        stats.setFeedbackReportStatuses(feedbackStatuses);
        stats.setPendingFeedbackReports(feedbackStatuses.getOrDefault("pending", 0L));

        return stats;
    }
}