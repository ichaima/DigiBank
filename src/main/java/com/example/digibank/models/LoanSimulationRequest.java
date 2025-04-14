package com.example.digibank.models;

import lombok.Data;

@Data
public class LoanSimulationRequest {
    private double loanAmount;
    private String repaymentPeriod;  // Needs to be converted to int
    private double monthlyIncome;
    private String insurance;  // "yes" or "no"

    public double getLoanAmount() {
        return loanAmount;
    }

    public String getRepaymentPeriod() {
        return repaymentPeriod;
    }

    public double getMonthlyIncome() {
        return monthlyIncome;
    }

    public String getInsurance() {
        return insurance;
    }
}

