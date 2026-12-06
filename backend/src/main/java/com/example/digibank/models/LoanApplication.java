package com.example.digibank.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Entity
@Table(name = "loan_applications")
@Getter
@Setter
public class LoanApplication {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private String userId;

    @Column(name = "keycloak_id")
    private String keycloakId;

    @Column(name = "user_name")
    private String userName;

    @Column(name = "user_email")
    private String userEmail;

    private String status = "DRAFT";

    @Column(columnDefinition = "jsonb")
    @JdbcTypeCode(SqlTypes.JSON)
    private String simulationData;

    @Column(columnDefinition = "jsonb", name = "offer_data")
    @JdbcTypeCode(SqlTypes.JSON)
    private String offerData;

    @Column(columnDefinition = "jsonb")
    @JdbcTypeCode(SqlTypes.JSON)
    private String stepData;

    @Column(columnDefinition = "jsonb")
    @JdbcTypeCode(SqlTypes.JSON)
    private String applicationData;

    private Integer currentStep;

    private LocalDateTime submissionDate;

    @Column(name = "interest_rate")
    private Double interestRate;

    @Column(name = "loan_amount")
    private Double loanAmount;

    @Column(name = "monthly_payment")
    private Double monthlyPayment;

    @Column(name = "repayment_period")
    private Integer repaymentPeriod;

    @Column(name = "total_repayment")
    private Double totalRepayment;

    @Column(name = "bank_name")
    private String bankName;

    @Column(name = "contract_document_url")
    private String contractDocumentUrl;  // Stores URL to the signed contract
    
    @Column(name = "rejection_reason", columnDefinition = "TEXT")
    private String rejectionReason;  // Detailed reason for rejection
    
    @Column(name = "agent_notes", columnDefinition = "TEXT")
    private String agentNotes;  // Internal notes from the agent
    
    @Column(name = "processed_by")
    private String processedBy;  // Stores agent's user ID
    
    @Column(name = "processed_at")
    private LocalDateTime processedAt;  // When action was taken
}