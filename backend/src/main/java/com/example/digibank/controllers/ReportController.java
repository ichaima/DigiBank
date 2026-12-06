package com.example.digibank.controllers;

import com.example.digibank.config.entities.Report;
import com.example.digibank.repositories.ReportRepository;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import java.util.List;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    @Autowired
    private ReportRepository reportRepository;

    // Public endpoint for submitting feedback
    @PostMapping("/submit")
    public ResponseEntity<?> submitReport(@Valid @RequestBody ReportRequest request) {
        Report report = new Report();
        report.setUserId(request.getUserId());
        report.setUserName(request.getUserName());
        report.setEmail(request.getEmail());
        report.setIssue(request.getIssue());
        report.setStatus("pending");

        reportRepository.save(report);
        return ResponseEntity.ok().body(new ResponseMessage("Report submitted successfully"));
    }

    // Admin-only endpoint to fetch reports
    @GetMapping
    @PreAuthorize("hasRole('digibank_admin')")
    public ResponseEntity<List<Report>> getReports() {
        List<Report> reports = reportRepository.findAll();
        return ResponseEntity.ok(reports);
    }

    // Admin-only endpoint to mark a report as fixed
    @PutMapping("/{id}/fix")
    @PreAuthorize("hasRole('digibank_admin')")
    public ResponseEntity<?> markReportAsFixed(@PathVariable Long id) {
        Report report = reportRepository.findById(id)
            .orElse(null);
        if (report == null) {
            return ResponseEntity.status(404)
                .body(new ResponseMessage("Report not found"));
        }
        if ("fixed".equalsIgnoreCase(report.getStatus())) {
            return ResponseEntity.status(400)
                .body(new ResponseMessage("Report is already fixed"));
        }
        report.setStatus("fixed");
        reportRepository.save(report);
        return ResponseEntity.ok()
            .body(new ResponseMessage("Report marked as fixed"));
    }
}

// DTO for request validation
class ReportRequest {
    private String userId;
    private String userName;
    private String email;
    private String issue;

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getUserName() { return userName; }
    public void setUserName(String userName) { this.userName = userName; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getIssue() { return issue; }
    public void setIssue(String issue) { this.issue = issue; }
}

// Response message
class ResponseMessage {
    private String message;

    public ResponseMessage(String message) {
        this.message = message;
    }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
}