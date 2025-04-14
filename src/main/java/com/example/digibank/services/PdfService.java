package com.example.digibank.services;

import com.example.digibank.models.LoanApplication;

public interface PdfService {
    byte[] generateLoanApplicationPdf(LoanApplication application);
}

