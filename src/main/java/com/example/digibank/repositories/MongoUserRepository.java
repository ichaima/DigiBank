package com.example.digibank.repositories;

import com.example.digibank.config.entities.MongoUser;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;


@Repository
public interface MongoUserRepository extends MongoRepository<MongoUser, String> {
    boolean existsByEmail(String email);
}
