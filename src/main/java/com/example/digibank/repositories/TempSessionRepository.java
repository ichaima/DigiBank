package com.example.digibank.repositories;

import com.example.digibank.models.TempSession;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.lang.NonNull;

import java.util.Optional;

public interface TempSessionRepository extends MongoRepository<TempSession, String> {
    @NonNull
    Optional<TempSession> findById(@NonNull String id);
}
