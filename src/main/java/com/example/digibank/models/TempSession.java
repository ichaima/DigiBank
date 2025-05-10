package com.example.digibank.models;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;

import java.time.LocalDateTime;
import java.util.Date;  // Note: java.util.Date (not java.time.LocalDateTime)

@Document(collection = "temp_sessions")
public class TempSession {
    @Id
    private String id;

    @Field("loan_simulation")
    private String loanSimulation;

    @Field("selected_offer")
    private String selectedOffer;

    @Field("created_at")
    private Date createdAt;  // Using java.util.Date

    @Field("expires_at")
    private Date expiresAt;  // Using java.util.Date

    public TempSession() {
        this.createdAt = new Date();
        this.expiresAt = new Date(System.currentTimeMillis() + 24 * 60 * 60 * 1000); // +24 hours
    }

    // Getters and Setters (must match the field type: Date)
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getLoanSimulation() { return loanSimulation; }
    public void setLoanSimulation(String loanSimulation) { this.loanSimulation = loanSimulation; }

    public String getSelectedOffer() { return selectedOffer; }
    public void setSelectedOffer(String selectedOffer) { this.selectedOffer = selectedOffer; }

    public Date getCreatedAt() { return createdAt; }  // Changed to Date
    public void setCreatedAt(Date createdAt) { this.createdAt = createdAt; }  // Changed to Date

    public Date getExpiresAt() { return expiresAt; }  // Changed to Date
    public void setExpiresAt(Date expiresAt) { this.expiresAt = expiresAt; }  // Changed to Date
}