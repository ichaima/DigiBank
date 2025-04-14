package com.example.digibank.repositories;

import com.example.digibank.models.LoanOffer;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LoanOfferRepository extends JpaRepository<LoanOffer, Long> {
    List<LoanOffer> findByLoanAmount(double loanAmount);
}