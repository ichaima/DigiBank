package com.example.digibank.models;

import java.util.List;

public class LoanSimulationResponse {
    private String message;
    private List<LoanOffer> offers;

    // Getters and setters
    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public List<LoanOffer> getOffers() {
        return offers;
    }

    public void setOffers(List<LoanOffer> offers) {
        this.offers = offers;
    }
}