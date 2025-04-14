package com.example.digibank.services;

import com.example.digibank.models.LoanOffer;
import com.example.digibank.repositories.LoanOfferRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class LoanOfferService {
    private final LoanOfferRepository loanOfferRepository;
    
    public LoanOfferService(LoanOfferRepository loanOfferRepository) {
        this.loanOfferRepository = loanOfferRepository;
    }    

    public List<LoanOffer> generateOffers(double loanAmount, int repaymentPeriod, double monthlyIncome, String insurance) {    
        double baseRate = 5.0;
        if (monthlyIncome < 1500) {
            baseRate += 1.5; 
        }
        if (insurance.equalsIgnoreCase("yes")) {
            baseRate -= 0.5; 
        }
    
        
        LoanOffer offer1 = createLoanOffer("Bank 1", loanAmount, baseRate, repaymentPeriod);
        LoanOffer offer2 = createLoanOffer("Bank 2", loanAmount, baseRate + 1, repaymentPeriod);
        LoanOffer offer3 = createLoanOffer("Bank 3", loanAmount, baseRate + 2.5, repaymentPeriod);
    
        loanOfferRepository.saveAll(List.of(offer1, offer2, offer3));
        return List.of(offer1, offer2, offer3);
    }
    

    private LoanOffer createLoanOffer(String bankName, double loanAmount, double interestRate, int repaymentPeriod) {
        LoanOffer offer = new LoanOffer();
        offer.setBankName(bankName);
        offer.setLoanAmount(loanAmount);
        offer.setInterestRate(interestRate);
        offer.setRepaymentPeriod(repaymentPeriod);
        offer.setMonthlyPayment(calculateMonthlyPayment(loanAmount, interestRate, repaymentPeriod));
        offer.setTotalRepayment(calculateTotalRepayment(loanAmount, interestRate, repaymentPeriod));
        return offer;
    }

    private double calculateMonthlyPayment(double loanAmount, double interestRate, int repaymentPeriod) {
        double monthlyInterestRate = interestRate / 100 / 12;
        if (monthlyInterestRate == 0) return loanAmount / repaymentPeriod;  // Edge case

        return (loanAmount * monthlyInterestRate) / (1 - Math.pow(1 + monthlyInterestRate, -repaymentPeriod));
    }

    private double calculateTotalRepayment(double loanAmount, double interestRate, int repaymentPeriod) {
        return calculateMonthlyPayment(loanAmount, interestRate, repaymentPeriod) * repaymentPeriod;
    }

}