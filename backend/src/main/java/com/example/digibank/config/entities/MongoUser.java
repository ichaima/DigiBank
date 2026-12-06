package com.example.digibank.config.entities;

import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Document(collection = "users")
@CompoundIndex(name = "unique_keycloak_id", def = "{'keycloakId': 1}", unique = true)
public class MongoUser {
    @Id
    private String id;

    private String keycloakId;

    private String email;

    private String firstName;

    private String lastName;
    
    @CreatedDate
    private LocalDateTime createdAt;

    public MongoUser() {
        this.createdAt = LocalDateTime.now();
    }

    public MongoUser(String keycloakId, String email, String firstName, String lastName) {
        this.keycloakId = keycloakId;
        this.email = email;
        this.firstName = firstName;
        this.lastName = lastName;
        this.createdAt = LocalDateTime.now();
    }

    // Getters and setters (unchanged)
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getKeycloakId() { return keycloakId; }
    public void setKeycloakId(String keycloakId) { this.keycloakId = keycloakId; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getFirstName() { return firstName; }
    public void setFirstName(String firstName) { this.firstName = firstName; }

    public String getLastName() { return lastName; }
    public void setLastName(String lastName) { this.lastName = lastName; }
    
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}