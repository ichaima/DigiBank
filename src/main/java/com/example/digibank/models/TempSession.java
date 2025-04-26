package com.example.digibank.models;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Document(collection = "temp_sessions")
public class TempSession {

    @Id
    private String id;

    private String loanSimulation;

    private String selectedOffer;

    private LocalDateTime createdAt;

    private LocalDateTime expiresAt;

    public TempSession() {
        this.createdAt = LocalDateTime.now();
        this.expiresAt = createdAt.plusHours(24); // Expires in 24 hours
    }

    public TempSession(String loanSimulation, String selectedOffer) {
        this.loanSimulation = loanSimulation;
        this.selectedOffer = selectedOffer;
        this.createdAt = LocalDateTime.now();
        this.expiresAt = createdAt.plusHours(24);
    }

    // Getters and Setters
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getLoanSimulation() { return loanSimulation; }
    public void setLoanSimulation(String loanSimulation) { this.loanSimulation = loanSimulation; }

    public String getSelectedOffer() { return selectedOffer; }
    public void setSelectedOffer(String selectedOffer) { this.selectedOffer = selectedOffer; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getExpiresAt() { return expiresAt; }
    public void setExpiresAt(LocalDateTime expiresAt) { this.expiresAt = expiresAt; }
}