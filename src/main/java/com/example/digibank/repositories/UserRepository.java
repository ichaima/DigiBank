package com.example.digibank.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import com.example.digibank.config.entities.User;
import org.springframework.stereotype.Repository;



@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    boolean existsByEmail(String email);
}
