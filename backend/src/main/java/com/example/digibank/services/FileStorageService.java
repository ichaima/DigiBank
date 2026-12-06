package com.example.digibank.services;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

@Service
public class FileStorageService {

    private final Path fileStorageLocation;
    private final String baseUrl;

    public FileStorageService(@Value("${file.upload-dir:uploads}") String uploadDir,
                             @Value("${server.base-url:http://localhost:9090}") String baseUrl) {
        this.fileStorageLocation = Paths.get(uploadDir).toAbsolutePath().normalize();
        this.baseUrl = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        try {
            Files.createDirectories(fileStorageLocation);
        } catch (Exception e) {
            throw new RuntimeException("Could not create upload directory", e);
        }
    }

    public String store(MultipartFile file) {
        try {
            if (file.isEmpty()) {
                throw new RuntimeException("Cannot store empty file");
            }

            String fileName = UUID.randomUUID().toString() + "_" + file.getOriginalFilename();
            Path targetLocation = fileStorageLocation.resolve(fileName);
            Files.copy(file.getInputStream(), targetLocation, StandardCopyOption.REPLACE_EXISTING);

            // Return full URL to the document endpoint
            return baseUrl + "/api/loan-applications/documents/" + fileName;
        } catch (Exception e) {
            throw new RuntimeException("Failed to store file: " + e.getMessage(), e);
        }
    }

    public String store(Path filePath) {
        try {
            if (!Files.exists(filePath) || Files.size(filePath) == 0) {
                throw new RuntimeException("Cannot store empty or non-existent file");
            }

            String originalFileName = filePath.getFileName().toString();
            String fileName = UUID.randomUUID().toString() + "_" + originalFileName;
            Path targetLocation = fileStorageLocation.resolve(fileName);
            Files.copy(filePath, targetLocation, StandardCopyOption.REPLACE_EXISTING);

            // Return full URL to the document endpoint, matching store(MultipartFile)
            return baseUrl + "/api/loan-applications/documents/" + fileName;
        } catch (Exception e) {
            throw new RuntimeException("Failed to store file: " + e.getMessage(), e);
        }
    }
}