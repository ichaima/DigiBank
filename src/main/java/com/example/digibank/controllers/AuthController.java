package com.example.digibank.controllers;

import com.example.digibank.config.entities.User;
import com.example.digibank.models.UserSession;
import com.example.digibank.config.entities.MongoUser;
import com.example.digibank.repositories.UserRepository;
import com.example.digibank.repositories.UserSessionRepository; 
import com.example.digibank.repositories.MongoUserRepository;
import com.example.digibank.payload.SignupRequest;
import com.example.digibank.payload.LoginRequest;
import com.example.digibank.payload.LoanSessionRequest;


import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;
import org.springframework.core.ParameterizedTypeReference;

import javax.validation.Valid;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Base64; 
import com.fasterxml.jackson.databind.JsonNode; 
import com.fasterxml.jackson.databind.ObjectMapper; 


@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final RestTemplate restTemplate;
    private final UserRepository userRepository;
    private final MongoUserRepository mongoUserRepository;
    private final UserSessionRepository userSessionRepository;

    @Value("${keycloak.auth-server-url}")
    private String keycloakServerUrl;

    @Value("${keycloak.realm}")
    private String realm;

    @Value("${keycloak.resource}")
    private String clientId;

    @Value("${keycloak.admin-username}")
    private String adminUsername;

    @Value("${keycloak.admin-password}")
    private String adminPassword;

    public AuthController(RestTemplate restTemplate, UserRepository userRepository,
                          MongoUserRepository mongoUserRepository, UserSessionRepository userSessionRepository) {
        this.restTemplate = restTemplate;
        this.userRepository = userRepository;
        this.mongoUserRepository = mongoUserRepository;
        this.userSessionRepository = userSessionRepository;
    }

    // ✅ Get Keycloak Admin Access Token
    private String getAdminAccessToken() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        String body = "grant_type=password"
                + "&client_id=admin-cli"
                + "&username=" + adminUsername
                + "&password=" + adminPassword;

        HttpEntity<String> entity = new HttpEntity<>(body, headers);

        ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
                keycloakServerUrl + "/realms/" + realm + "/protocol/openid-connect/token",
                HttpMethod.POST,
                entity,
                new ParameterizedTypeReference<>() {}
        );

        Map<String, Object> responseBody = response.getBody();
        if (responseBody == null || !responseBody.containsKey("access_token")) {
            throw new RuntimeException("Failed to get access token from Keycloak");
        }

        return responseBody.get("access_token").toString();
    }

    // ✅ Extract User ID from JWT Token
    private String extractUserIdFromToken(String token) {
        try {
            String[] chunks = token.split("\\.");
            Base64.Decoder decoder = Base64.getUrlDecoder();
            String payload = new String(decoder.decode(chunks[1]), StandardCharsets.UTF_8);

            ObjectMapper objectMapper = new ObjectMapper();
            JsonNode jsonNode = objectMapper.readTree(payload);
            return jsonNode.get("sub").asText();
        } catch (Exception e) {
            return null;
        }
    }

    // ✅ SIGNUP: Register User in Keycloak & Save in Databases
    @PostMapping("/signup")
    public ResponseEntity<?> register(@Valid @RequestBody SignupRequest request) {
        try {
            String adminToken = getAdminAccessToken();

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.setBearerAuth(adminToken);

            Map<String, Object> userPayload = new HashMap<>();
            userPayload.put("username", request.getEmail());
            userPayload.put("email", request.getEmail());
            userPayload.put("firstName", request.getFirstName());
            userPayload.put("lastName", request.getLastName());
            userPayload.put("enabled", true);

            List<Map<String, Object>> credentials = new ArrayList<>();
            Map<String, Object> passwordCredential = new HashMap<>();
            passwordCredential.put("type", "password");
            passwordCredential.put("value", request.getPassword());
            passwordCredential.put("temporary", false);
            credentials.add(passwordCredential);
            userPayload.put("credentials", credentials);

            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(userPayload, headers);

            ResponseEntity<String> response = restTemplate.exchange(
                    keycloakServerUrl + "/admin/realms/" + realm + "/users",
                    HttpMethod.POST,
                    entity,
                    String.class
            );

            if (response.getStatusCode() == HttpStatus.CREATED) {
                // Extract the user ID from the response header
                URI location = response.getHeaders().getLocation();
                if (location == null) {
                    return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                            .body(Collections.singletonMap("error", "User ID not found in response header"));
                }

                String userId = location.getPath().replaceAll(".*/([^/]+)$", "$1");
                // Save user in PostgreSQL
                User postgresUser = new User(userId, request.getEmail(), request.getFirstName(), request.getLastName());
                userRepository.save(postgresUser);

                // Save user in MongoDB
                MongoUser mongoUser = new MongoUser(userId, request.getEmail(), request.getFirstName(), request.getLastName());
                mongoUserRepository.save(mongoUser);

                return ResponseEntity.ok(Collections.singletonMap("message", "User created successfully"));
            }
            return ResponseEntity.status(response.getStatusCode()).body(Collections.singletonMap("error", "Failed to create user"));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Collections.singletonMap("error", e.getMessage()));
        }
    }

    // ✅ LOGIN: Authenticate User & Save Session Data
    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@Valid @RequestBody LoginRequest request) {
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
    
            String body = "grant_type=password" +
                    "&client_id=" + clientId +
                    "&username=" + URLEncoder.encode(request.getUsername(), StandardCharsets.UTF_8) +
                    "&password=" + URLEncoder.encode(request.getPassword(), StandardCharsets.UTF_8);
    
            HttpEntity<String> entity = new HttpEntity<>(body, headers);
    
            ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
                    keycloakServerUrl + "/realms/" + realm + "/protocol/openid-connect/token",
                    HttpMethod.POST,
                    entity,
                    new ParameterizedTypeReference<>() {}
            );
    
            if (response.getStatusCode() == HttpStatus.OK) {
                Map<String, Object> responseData = response.getBody();
                
                if (responseData == null || !responseData.containsKey("access_token")) {
                    return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                            .body(Map.of("status", "error", "message", "Invalid login response from Keycloak"));
                }
    
                String accessToken = (String) responseData.get("access_token");
                String userId = extractUserIdFromToken(accessToken);
    
                if (userId == null) {
                    return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                            .body(Map.of("status", "error", "message", "UserId could not be extracted"));
                }
    
                boolean isLoanApplication = request.getSelectedOffer() != null;
    
                // Update session (we don't need to store the return value since we're using the flags)
                userSessionRepository.updateUserSession(
                    userId,
                    request.getLoanDetails(),
                    isLoanApplication ? request.getSelectedOffer() : null
                );
    
                // Build response
                Map<String, Object> responseBody = new HashMap<>();
                responseBody.put("status", "success");
                responseBody.put("message", "Login successful");
                
                Map<String, Object> responseDataMap = new HashMap<>();
                responseDataMap.put("access_token", accessToken);
                responseDataMap.put("refresh_token", responseData.get("refresh_token"));
                responseDataMap.put("expires_in", responseData.get("expires_in"));
                responseDataMap.put("userId", userId);
                
                if (isLoanApplication) {
                    responseDataMap.put("isLoanApplication", true);
                    responseDataMap.put("shouldContinueLoan", true);
                }
                
                responseBody.put("data", responseDataMap);
    
                return ResponseEntity.ok(responseBody);
            }
    
            return ResponseEntity.status(response.getStatusCode())
                    .body(Map.of("status", "error", "message", "Login failed"));
    
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("status", "error", "message", e.getMessage()));
        }
    }

    @PostMapping("/saveLoanSession")
    public ResponseEntity<Map<String, Object>> saveLoanSession(@RequestBody LoanSessionRequest request) {
        try {
            // Use the repository's update method
            UserSession session = userSessionRepository.updateUserSession(
                request.getUserId(),
                request.getLoanSimulation(),
                request.getSelectedOffer()
            );
            
            return ResponseEntity.ok(Map.of(
                "status", "success",
                "message", "Loan session saved successfully",
                "sessionId", session.getId(),
                "shouldContinueLoan", true,  // Explicit flag
                "isLoanApplication", true    // For backward compatibility
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of(
                    "status", "error",
                    "message", "Error saving loan session: " + e.getMessage()
                ));
        }
    }
}
