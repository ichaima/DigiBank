package com.example.digibank.services.impl;

import com.example.digibank.models.LoanApplication;
import com.example.digibank.services.PdfService;
import org.springframework.stereotype.Service;

@Service
public class PdfServiceImpl implements PdfService {

    @Override
    public byte[] generateLoanApplicationPdf(LoanApplication application) {
        // Temporary placeholder logic
        String content = "Loan Application PDF\n\n" +
                         "ID: " + application.getId() + "\n" +
                         "Status: " + application.getStatus();
        return content.getBytes(); // Replace with real PDF logic later
    }
}

