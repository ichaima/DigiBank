package com.example.digibank.models;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;

import javax.validation.constraints.NotNull;
import java.time.LocalDateTime;
import java.util.UUID;

@Document(collection = "user_sessions")
@CompoundIndex(name = "unique_user_id", def = "{'user_id': 1}", unique = true)
public class UserSession {
    @Id
    private String id;

    @Field("user_id")
    @NotNull
    private String userId;

    @Field("step_data")
    private String stepData;

    @Field("loan_simulation")
    private String loanSimulation;

    @Field("selected_offer")
    private String selectedOffer;

    @Field("application_status")
    private String applicationStatus;

    @Field("current_step")
    private Integer currentStep;

    @Field("created_at")
    private LocalDateTime createdAt;

    @Field("updated_at")
    private LocalDateTime updatedAt;

    @Field("is_active")
    private Boolean isActive = true;

    public UserSession() {
        this.id = UUID.randomUUID().toString();
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
        this.stepData = "{}";
        this.loanSimulation = "{}";
        this.selectedOffer = "{}";
    }

    public UserSession(String userId, String stepData, String selectedOffer, String applicationStatus) {
        this.id = UUID.randomUUID().toString();
        this.userId = userId;
        this.stepData = stepData != null ? stepData : "{}";
        this.selectedOffer = selectedOffer != null ? selectedOffer : "{}";
        this.applicationStatus = applicationStatus;
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    public void mergeFrom(TempSession tempSession) {
        if (tempSession != null) {
            this.setLoanSimulation(tempSession.getLoanSimulation());
            this.setSelectedOffer(tempSession.getSelectedOffer());
            this.setUpdatedAt(LocalDateTime.now());
        }
    }

    // Getters and Setters
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getStepData() { return stepData; }
    public void setStepData(String stepData) { 
        this.stepData = stepData != null ? stepData : "{}";
        this.updatedAt = LocalDateTime.now();
    }

    public String getLoanSimulation() { return loanSimulation; }
    public void setLoanSimulation(String loanSimulation) { 
        this.loanSimulation = loanSimulation != null ? loanSimulation : "{}";
        this.updatedAt = LocalDateTime.now();
    }

    public String getSelectedOffer() { return selectedOffer; }
    public void setSelectedOffer(String selectedOffer) { 
        this.selectedOffer = selectedOffer != null ? selectedOffer : "{}";
        this.updatedAt = LocalDateTime.now();
    }

    public String getApplicationStatus() { return applicationStatus; }
    public void setApplicationStatus(String applicationStatus) { 
        this.applicationStatus = applicationStatus;
        this.updatedAt = LocalDateTime.now();
    }

    public Integer getCurrentStep() { return currentStep; }
    public void setCurrentStep(Integer currentStep) { 
        this.currentStep = currentStep;
        this.updatedAt = LocalDateTime.now();
    }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public Boolean getIsActive() { return isActive; }
    public void setIsActive(Boolean isActive) { this.isActive = isActive; }
}