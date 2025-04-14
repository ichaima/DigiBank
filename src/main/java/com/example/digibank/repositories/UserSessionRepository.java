package com.example.digibank.repositories;

import com.example.digibank.models.UserSession;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserSessionRepository extends MongoRepository<UserSession, String> {

    @Query("{ 'userId': ?0 }")
    Optional<UserSession> findOneByUserId(String userId);

    // ✅ This is the missing method that caused your error
    @Query("{ 'userId': ?0, 'applicationStatus': ?1 }")
    List<UserSession> findByUserIdAndApplicationStatus(String userId, String status);

    // ✅ Default methods for update and find-or-create
    default UserSession updateUserSession(String userId, String loanSimulation, String selectedOffer) {
        UserSession session = findOneByUserId(userId)
            .orElseGet(() -> new UserSession(userId, null, null, "IN_PROGRESS"));

        if (loanSimulation != null) {
            session.setLoanSimulation(loanSimulation);
        }
        if (selectedOffer != null) {
            session.setSelectedOffer(selectedOffer);
        }

        session.setApplicationStatus("IN_PROGRESS");
        return save(session);
    }

    default UserSession findOrCreateBasicSession(String userId) {
        return findOneByUserId(userId)
            .orElseGet(() -> save(new UserSession(userId, null, null, "IN_PROGRESS")));
    }

    Optional<UserSession> findTopByUserIdOrderByCreatedAtDesc(String userId);
}

