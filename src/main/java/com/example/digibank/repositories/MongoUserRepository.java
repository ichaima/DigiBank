package com.example.digibank.repositories;

import com.example.digibank.config.entities.MongoUser;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface MongoUserRepository extends MongoRepository<MongoUser, String> {
    boolean existsByEmail(String email);
    MongoUser findByKeycloakId(String keycloakId);
}
