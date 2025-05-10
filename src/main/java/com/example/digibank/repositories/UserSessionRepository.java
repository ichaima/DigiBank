package com.example.digibank.repositories;

import com.example.digibank.models.UserSession;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserSessionRepository extends MongoRepository<UserSession, String> {
    Logger log = LoggerFactory.getLogger(UserSessionRepository.class);

    // Keep the original method (Spring Data automatically implements this)
    Optional<UserSession> findTopByUserIdOrderByCreatedAtDesc(String userId);

    // Default method for logging that calls the Spring-implemented method
    default Optional<UserSession> findTopByUserIdWithLogging(String userId) {
        log.info("Executing findTopByUserIdOrderByCreatedAtDesc for userId: {}", userId);
        Optional<UserSession> result = findTopByUserIdOrderByCreatedAtDesc(userId);
        
        if (result.isPresent()) {
            log.info("Found UserSession for userId: {}, id: {}, createdAt: {}", 
                    userId, result.get().getId(), result.get().getCreatedAt());
        } else {
            log.info("No UserSession found for userId: {}", userId);
        }
        return result;
    }

    // Keep this method to fetch all sessions for a user
    List<UserSession> findAllByUserId(String userId);
    
    // Replace the ambiguous findOneByUserId with this explicit query
    @Query(value = "{'userId': ?0}", sort = "{'createdAt': -1}")
    Optional<UserSession> findLatestByUserId(String userId);
    Optional<UserSession> findByUserId(String userId);
}