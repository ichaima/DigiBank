package com.example.digibank.controllers;

import com.example.digibank.models.LoanSimulationRequest;
import com.example.digibank.models.LoanSimulationResponse;
import com.example.digibank.services.LoanOfferService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/loan-simulation")
public class LoanSimulationController {

    private final LoanOfferService loanOfferService;

    public LoanSimulationController(LoanOfferService loanOfferService) {
        this.loanOfferService = loanOfferService;
    }

    @PostMapping
    public LoanSimulationResponse simulateLoan(@RequestBody LoanSimulationRequest request) {
        LoanSimulationResponse response = new LoanSimulationResponse();
        response.setMessage("Loan simulation successful");
        response.setOffers(loanOfferService.generateOffers(
        request.getLoanAmount(), 
        Integer.parseInt(request.getRepaymentPeriod()),
        request.getMonthlyIncome(),  
        request.getInsurance()       
    ));
        return response;
    }
}