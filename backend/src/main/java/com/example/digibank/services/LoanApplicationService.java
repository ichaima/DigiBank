package com.example.digibank.services;

import com.example.digibank.models.LoanApplication;
import com.example.digibank.repositories.LoanApplicationRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class LoanApplicationService {

    private final LoanApplicationRepository loanApplicationRepository;

    public LoanApplicationService(LoanApplicationRepository loanApplicationRepository) {
        this.loanApplicationRepository = loanApplicationRepository;
    }

    public LoanApplication saveLoanApplication(LoanApplication loanApplication) {
        return loanApplicationRepository.save(loanApplication);
    }

    public List<LoanApplication> getLoanApplicationsByUserId(String userId) {
        return loanApplicationRepository.findByUserIdAndStatus(userId, "SUBMITTED");
    }
}