package com.example.digibank.models;

import lombok.Data;

@Data
public class LoanSimulationRequest {
    private double loanAmount;
    private String repaymentPeriod;  // Needs to be converted to int
    private double monthlyIncome;
    private boolean insurance;  // "yes" or "no"

    public double getLoanAmount() {
        return loanAmount;
    }

    public String getRepaymentPeriod() {
        return repaymentPeriod;
    }

    public double getMonthlyIncome() {
        return monthlyIncome;
    }

    public boolean getInsurance() {
        return insurance;
    }
}

