package com.example.digibank.repositories;

import com.example.digibank.config.entities.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {    
    boolean existsByEmail(String email);
    User findByKeycloakId(String keycloakId);
}