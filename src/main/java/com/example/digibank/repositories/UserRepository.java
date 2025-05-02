package com.example.digibank.repositories;

import com.example.digibank.config.entities.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;


@Repository
public interface UserRepository extends JpaRepository<User, Long> {    
    boolean existsByEmail(String email);
    Optional<User> findByKeycloakId(String keycloakId);  
}