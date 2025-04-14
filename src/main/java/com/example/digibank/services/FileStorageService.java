package com.example.digibank.services;

import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import jakarta.annotation.PostConstruct;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

@Service
public class FileStorageService {
    private final Path rootLocation = Paths.get("uploads");

    @PostConstruct
    public void init() {
        try {
            Files.createDirectories(rootLocation);
        } catch (IOException e) {
            throw new RuntimeException("Could not initialize storage folder", e);
        }
    }

    public String store(MultipartFile file) throws Exception {
        if (file.isEmpty()) throw new Exception("Failed to store empty file.");
        
        String filename = UUID.randomUUID() + "_" + file.getOriginalFilename();
        Path destination = this.rootLocation.resolve(filename);
        
        // Additional validation
        if (file.getSize() > 5_242_880) { // 5MB limit
            throw new Exception("File size exceeds 5MB limit");
        }
        
        Files.copy(file.getInputStream(), destination);
        System.out.println("Stored at: " + destination.toAbsolutePath());
        return "/uploads/" + filename; // Return accessible path
    }
}