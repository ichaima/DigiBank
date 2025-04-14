package com.example.digibank.models;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;


@Data
@Entity
@Table(name = "loan_applications") 

public class LoanApplication {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String userId; 
    private double loanAmount;
    private String bankName;
    private double interestRate;
    private int repaymentPeriod;
    private double monthlyPayment;
    private double totalRepayment;
    @Column(name = "application_data", columnDefinition = "TEXT")
    private String applicationData;
    private String status;
    private LocalDateTime submissionDate;
}