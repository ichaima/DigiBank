package com.example.digibank.repositories;

import com.example.digibank.models.UserSession;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface UserSessionRepository extends MongoRepository<UserSession, String> {
    Optional<UserSession> findTopByUserIdOrderByCreatedAtDesc(String userId);
    List<UserSession> findAllByUserId(String userId);
    Optional<UserSession> findOneByUserId(String userId); // Consider removing or clarifying
}

