package com.example.digibank.services;

import com.example.digibank.models.LoanOffer;
import com.example.digibank.repositories.LoanOfferRepository;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;

@Service
public class LoanOfferService {
    private final LoanOfferRepository loanOfferRepository;

    public LoanOfferService(LoanOfferRepository loanOfferRepository) {
        this.loanOfferRepository = loanOfferRepository;
    }

    public List<LoanOffer> generateOffers(double loanAmount, int repaymentPeriod, double monthlyIncome, boolean insurance) {
        // Constraint enforcement
        if (loanAmount > 25000 || repaymentPeriod > 36) {
            throw new IllegalArgumentException("Invalid input: max loan amount is 25,000 and max repayment period is 36 months.");
        }
    
        double interestRate = 8.5;
    
        if (monthlyIncome < 1000) {
            interestRate += 2.0;
        } else if (monthlyIncome < 1500) {
            interestRate += 1.0;
        }
    
        if (loanAmount > 10000) {
            interestRate += 1.5;
        }
    
        if (repaymentPeriod > 12) {
            interestRate += 1.0;
        }
    
        if (insurance) {  // Fixed: Use boolean check
            interestRate -= 0.5;
        }

        LoanOffer offer = createLoanOffer("DigiBank", loanAmount, interestRate, repaymentPeriod);
        loanOfferRepository.save(offer);
        return Collections.singletonList(offer);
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
        if (monthlyInterestRate == 0) return loanAmount / repaymentPeriod;
        return (loanAmount * monthlyInterestRate) / (1 - Math.pow(1 + monthlyInterestRate, -repaymentPeriod));
    }

    private double calculateTotalRepayment(double loanAmount, double interestRate, int repaymentPeriod) {
        return calculateMonthlyPayment(loanAmount, interestRate, repaymentPeriod) * repaymentPeriod;
    }
}
