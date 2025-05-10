package com.example.digibank.repositories;

import com.example.digibank.config.entities.MongoUser;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.List;
import java.util.Optional;


public interface MongoUserRepository extends MongoRepository<MongoUser, String> {
    Logger log = LoggerFactory.getLogger(MongoUserRepository.class);
    
    boolean existsByEmail(String email);

    // Plain query without sorting by createdAt which is causing the issue
    List<MongoUser> findAllByKeycloakId(String keycloakId);
    
    // IMPORTANT: This implementation avoids the problematic sort by createdAt
    default Optional<MongoUser> findByKeycloakId(String keycloakId) {
        try {
            List<MongoUser> users = findAllByKeycloakId(keycloakId);
            
            if (users.isEmpty()) {
                return Optional.empty();
            }
            
            if (users.size() > 1) {
                log.warn("Found {} duplicate users with keycloakId: {}. Using first record.", 
                        users.size(), keycloakId);
            }
            
            return Optional.of(users.get(0));
        } catch (Exception e) {
            log.error("Error finding user by keycloakId: " + keycloakId, e);
            
            // Manual fallback query if the standard repository method fails
            MongoUser user = getFirstUserByKeycloakId(keycloakId);
            if (user != null) {
                return Optional.of(user);
            }
            
            return Optional.empty();
        }
    }
    
    // Manual query method to get a single user without using createdAt sorting
    @Query(value = "{ 'keycloakId' : ?0 }", fields = "{}")
    MongoUser getFirstUserByKeycloakId(String keycloakId);
}