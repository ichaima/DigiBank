package com.example.digibank.config.entities;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import jakarta.persistence.*;

@Entity
@Table(name = "users")
@Getter @Setter @NoArgsConstructor  // ✅ No need for manual default constructor
public class User {
    @Id
    private String id;
    private String email;
    private String firstName;
    private String lastName;

    // ✅ Custom constructor
    public User(String id, String email, String firstName, String lastName) {
        this.id = id;
        this.email = email;
        this.firstName = firstName;
        this.lastName = lastName;
    }
}

