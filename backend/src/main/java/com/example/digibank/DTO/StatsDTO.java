package com.example.digibank.DTO;

import java.util.Map;

public class StatsDTO {
    private long totalUsers;
    private long totalLoanApplications;
    private long pendingLoanApplications;
    private long totalFeedbackReports;
    private long pendingFeedbackReports;
    private Map<String, Long> loanApplicationStatuses;
    private Map<String, Long> feedbackReportStatuses;

    // Getters and setters
    public long getTotalUsers() { return totalUsers; }
    public void setTotalUsers(long totalUsers) { this.totalUsers = totalUsers; }
    public long getTotalLoanApplications() { return totalLoanApplications; }
    public void setTotalLoanApplications(long totalLoanApplications) { this.totalLoanApplications = totalLoanApplications; }
    public long getPendingLoanApplications() { return pendingLoanApplications; }
    public void setPendingLoanApplications(long pendingLoanApplications) { this.pendingLoanApplications = pendingLoanApplications; }
    public long getTotalFeedbackReports() { return totalFeedbackReports; }
    public void setTotalFeedbackReports(long totalFeedbackReports) { this.totalFeedbackReports = totalFeedbackReports; }
    public long getPendingFeedbackReports() { return pendingFeedbackReports; }
    public void setPendingFeedbackReports(long pendingFeedbackReports) { this.pendingFeedbackReports = pendingFeedbackReports; }
    public Map<String, Long> getLoanApplicationStatuses() { return loanApplicationStatuses; }
    public void setLoanApplicationStatuses(Map<String, Long> loanApplicationStatuses) { this.loanApplicationStatuses = loanApplicationStatuses; }
    public Map<String, Long> getFeedbackReportStatuses() { return feedbackReportStatuses; }
    public void setFeedbackReportStatuses(Map<String, Long> feedbackReportStatuses) { this.feedbackReportStatuses = feedbackReportStatuses; }
}