package com.example.digibank.models;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
public class LoanOffer {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String bankName; 
    private double loanAmount;
    private double interestRate;
    private int repaymentPeriod;
    private double monthlyPayment;
    private double totalRepayment;

    public double getLoanAmount() {
    return loanAmount;
}

public void setLoanAmount(double loanAmount) {
    this.loanAmount = loanAmount;
}

public double getInterestRate() {
    return interestRate;
}

public void setInterestRate(double interestRate) {
    this.interestRate = interestRate;
}

public int getRepaymentPeriod() {
    return repaymentPeriod;
}

public void setRepaymentPeriod(int repaymentPeriod) {
    this.repaymentPeriod = repaymentPeriod;
}

public double getMonthlyPayment() {
    return monthlyPayment;
}

public void setMonthlyPayment(double monthlyPayment) {
    this.monthlyPayment = monthlyPayment;
}

public double getTotalRepayment() {
    return totalRepayment;
}

public void setTotalRepayment(double totalRepayment) {
    this.totalRepayment = totalRepayment;
}
}

