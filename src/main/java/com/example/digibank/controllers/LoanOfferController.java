package com.example.digibank.controllers;

import com.example.digibank.models.LoanOffer;
import com.example.digibank.services.LoanOfferService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/offers")
@CrossOrigin(origins = "http://localhost:4200") 
public class LoanOfferController {

    private final LoanOfferService loanOfferService;

    public LoanOfferController(LoanOfferService loanOfferService) {
        this.loanOfferService = loanOfferService;
    }

    @GetMapping("/{loanAmount}/{repaymentPeriod}/{monthlyIncome}/{insurance}")
    public List<LoanOffer> getOffers(
        @PathVariable double loanAmount,
        @PathVariable int repaymentPeriod,
        @PathVariable double monthlyIncome,
        @PathVariable boolean insurance
    ) {
        return loanOfferService.generateOffers(loanAmount, repaymentPeriod, monthlyIncome, insurance);
    }
}
