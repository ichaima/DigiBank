package com.example.digibank.repositories;

import com.example.digibank.models.LoanApplications;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface LoanApplicationsRepository extends MongoRepository<LoanApplications, String> {
    List<LoanApplications> findByUserId(String userId);
}
