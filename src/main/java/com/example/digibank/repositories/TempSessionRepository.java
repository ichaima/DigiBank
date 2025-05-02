package com.example.digibank.repositories;

import com.example.digibank.models.TempSession;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface TempSessionRepository extends MongoRepository<TempSession, String> {
    Logger log = LoggerFactory.getLogger(TempSessionRepository.class);

    // Let Spring implement the actual findById
    @Override
    @NonNull
    Optional<TempSession> findById(@NonNull String id);

    // Logging wrapper that calls Spring's implementation
    default Optional<TempSession> findByIdWithLogging(@NonNull String id) {
        log.info("Executing findById for TempSession with id: {}", id);
        Optional<TempSession> result = findById(id); // Calls Spring's implementation
        if (result.isPresent()) {
            log.info("Found TempSession: id={}, createdAt={}, expiresAt={}", 
                    result.get().getId(), result.get().getCreatedAt(), result.get().getExpiresAt());
        } else {
            log.warn("No TempSession found for id: {}", id);
        }
        return result;
    }

    // Let Spring implement the actual deleteById
    @Override
    void deleteById(@NonNull String id);

    // Logging wrapper for delete
    default void deleteByIdWithLogging(@NonNull String id) {
        log.info("Deleting TempSession with id: {}", id);
        deleteById(id); // Calls Spring's implementation
        log.info("Deletion requested for TempSession with id: {}", id);
    }
}