package com.example.digibank.config.entities;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "users")
@Getter
@Setter
@NoArgsConstructor  // ✅ This automatically generates the default constructor
public class MongoUser {
    @Id
    private String id;
    private String email;
    private String firstName;
    private String lastName;

    // ✅ Custom constructor
    public MongoUser(String id, String email, String firstName, String lastName) {
        this.id = id;
        this.email = email;
        this.firstName = firstName;
        this.lastName = lastName;
    }
}

