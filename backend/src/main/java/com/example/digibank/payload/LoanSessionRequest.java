package com.example.digibank.payload;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class LoanSessionRequest {
    private String userId;
    private String loanSimulation;
    private String selectedOffer;
}
