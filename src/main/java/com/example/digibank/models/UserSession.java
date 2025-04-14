package com.example.digibank.models;

import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.index.Indexed;
import javax.validation.constraints.NotBlank;
import java.util.Date;

@Document(collection = "user_sessions")
public class UserSession {
    @Id
    private String id;

    @Indexed(unique = true)
    @NotBlank
    private String userId;
    
    private String loanSimulation;
    private String selectedOffer;
    private String applicationStatus = "IN_PROGRESS";
    private String stepData;

    private Integer currentStep;

    @CreatedDate
    private Date createdAt;
    
    @LastModifiedDate
    private Date updatedAt;

    

    public UserSession() {
    }

    public UserSession(String userId, String loanSimulation, 
                     String selectedOffer, String applicationStatus) {
        this.userId = userId;
        this.loanSimulation = loanSimulation; 
        this.selectedOffer = selectedOffer;   
        this.applicationStatus = applicationStatus != null ? 
                               applicationStatus : "IN_PROGRESS";
    }

    public boolean isActiveLoanApplication() {
        return selectedOffer != null && 
              !selectedOffer.isEmpty() && 
              !selectedOffer.equals("null") &&
              "IN_PROGRESS".equals(applicationStatus);
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getLoanSimulation() { return loanSimulation; }
    public void setLoanSimulation(String loanSimulation) { 
        this.loanSimulation = loanSimulation; 
    }

    public String getSelectedOffer() { return selectedOffer; }
    public void setSelectedOffer(String selectedOffer) { 
        this.selectedOffer = selectedOffer; 
    }

    public String getApplicationStatus() { return applicationStatus; }
    public void setApplicationStatus(String applicationStatus) { 
        this.applicationStatus = applicationStatus; 
    }

    public Integer getCurrentStep() {
        return currentStep;
    }

    public void setCurrentStep(Integer currentStep) {
        this.currentStep = currentStep;
    }

    public String getStepData() { return stepData; }
    public void setStepData(String stepData) { this.stepData = stepData; }

    public Date getCreatedAt() { return createdAt; }
    public Date getUpdatedAt() { return updatedAt; }
}

