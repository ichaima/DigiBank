package com.example.digibank.repositories;

import com.example.digibank.config.entities.MongoUser;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.Optional;


public interface MongoUserRepository extends MongoRepository<MongoUser, String> {
    boolean existsByEmail(String email);
    Optional<MongoUser> findByKeycloakId(String keycloakId);  
}
