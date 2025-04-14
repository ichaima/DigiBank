package com.example.digibank.models;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.LocalDateTime;

@Document(collection = "loan_applications") // Specifies this entity is stored in MongoDB
public class LoanApplications {

    @Id
    private String id; // MongoDB uses String IDs
    private String userId;
    private double loanAmount;
    private String status;
    private LocalDateTime createdAt;

    // Constructors
    public LoanApplications() {
        this.createdAt = LocalDateTime.now();
    }

    public LoanApplications(String userId, double loanAmount, String status) {
        this.userId = userId;
        this.loanAmount = loanAmount;
        this.status = status;
        this.createdAt = LocalDateTime.now();
    }

    // Getters and Setters
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public double getLoanAmount() { return loanAmount; }
    public void setLoanAmount(double loanAmount) { this.loanAmount = loanAmount; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public LocalDateTime getCreatedAt() { return createdAt; }
}

