package com.example.digibank.controllers;

import com.example.digibank.config.entities.User;
import com.example.digibank.models.UserSession;
import com.example.digibank.models.TempSession;
import com.example.digibank.config.entities.MongoUser;
import com.example.digibank.repositories.UserRepository;
import com.example.digibank.repositories.UserSessionRepository; 
import com.example.digibank.repositories.TempSessionRepository;
import com.example.digibank.repositories.MongoUserRepository;
import com.example.digibank.payload.SignupRequest;
import com.example.digibank.payload.LoginRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.core.ParameterizedTypeReference;

import javax.validation.Valid;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Base64;
import java.util.Collections;

import com.fasterxml.jackson.databind.JsonNode; 
import com.fasterxml.jackson.databind.ObjectMapper; 


@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final RestTemplate restTemplate;
    private final UserRepository userRepository;
    private final MongoUserRepository mongoUserRepository;
    private final UserSessionRepository userSessionRepository;
    private final TempSessionRepository tempSessionRepository;
    private final ObjectMapper objectMapper;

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

    public AuthController(
        RestTemplate restTemplate,
        UserRepository userRepository,
        MongoUserRepository mongoUserRepository,
        UserSessionRepository userSessionRepository,
        TempSessionRepository tempSessionRepository,
        ObjectMapper objectMapper
    ) {
        this.restTemplate = restTemplate;
        this.userRepository = userRepository;
        this.mongoUserRepository = mongoUserRepository;
        this.userSessionRepository = userSessionRepository;
        this.tempSessionRepository = tempSessionRepository;
        this.objectMapper = objectMapper;
    }

    private String getAdminAccessToken() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
        body.add("grant_type", "password");
        body.add("client_id", "admin-cli");
        body.add("username", adminUsername);
        body.add("password", adminPassword);

        HttpEntity<MultiValueMap<String, String>> entity = new HttpEntity<>(body, headers);

        ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
            keycloakServerUrl + "/realms/" + realm + "/protocol/openid-connect/token",
            HttpMethod.POST,
            entity,
            new ParameterizedTypeReference<>() {}
        );

        Map<String, Object> responseBody = response.getBody();
        if (responseBody == null || !responseBody.containsKey("access_token")) {
            throw new RuntimeException("Failed to get admin access token from Keycloak");
        }

        return responseBody.get("access_token").toString();
    }

    private String extractUserIdFromToken(String token) {
        try {
            String[] chunks = token.split("\\.");
            Base64.Decoder decoder = Base64.getUrlDecoder();
            String payload = new String(decoder.decode(chunks[1]), StandardCharsets.UTF_8);

            JsonNode jsonNode = objectMapper.readTree(payload);
            return jsonNode.get("sub").asText();
        } catch (Exception e) {
            throw new RuntimeException("Failed to extract userId from token", e);
        }
    }

    @PostMapping("/signup")
    public ResponseEntity<?> register(@Valid @RequestBody SignupRequest request) {
        try {
            if (userRepository.existsByEmail(request.getEmail())) {
                return ResponseEntity.badRequest()
                    .body(Map.of("error", "Email already exists"));
            }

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
                URI location = response.getHeaders().getLocation();
                if (location == null) {
                    return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                        .body(Map.of("error", "User ID not found in response header"));
                }

                String keycloakId = location.getPath().replaceAll(".*/([^/]+)$", "$1");

                User postgresUser = new User(keycloakId, request.getEmail(), request.getFirstName(), request.getLastName());
                userRepository.save(postgresUser);

                MongoUser mongoUser = new MongoUser(keycloakId, request.getEmail(), request.getFirstName(), request.getLastName());
                mongoUserRepository.save(mongoUser);

                return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "message", "User created successfully",
                    "userId", keycloakId
                ));
            }
            return ResponseEntity.status(response.getStatusCode())
                .body(Map.of("error", "Failed to create user in Keycloak"));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", "Signup failed: " + e.getMessage()));
        }
    }

    private List<String> getUserRoles(String accessToken) {
        try {
            String[] chunks = accessToken.split("\\.");
            Base64.Decoder decoder = Base64.getUrlDecoder();
            String payload = new String(decoder.decode(chunks[1]), StandardCharsets.UTF_8);
    
            JsonNode jsonNode = objectMapper.readTree(payload);
            JsonNode realmAccess = jsonNode.get("realm_access");
            if (realmAccess != null) {
                JsonNode rolesNode = realmAccess.get("roles");
                if (rolesNode != null && rolesNode.isArray()) {
                    List<String> roles = new ArrayList<>();
                    for (JsonNode role : rolesNode) {
                        roles.add(role.asText());
                    }
                    return roles;
                }
            }
            return Collections.emptyList();
        } catch (Exception e) {
            throw new RuntimeException("Failed to extract roles from token", e);
        }
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@Valid @RequestBody LoginRequest request) {
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
    
            MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
            body.add("grant_type", "password");
            body.add("client_id", clientId);
            body.add("username", request.getUsername());
            body.add("password", request.getPassword());            
    
            HttpEntity<MultiValueMap<String, String>> entity = new HttpEntity<>(body, headers);
    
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
                String keycloakId = extractUserIdFromToken(accessToken);
                
                // NEW: Extract user roles from the access token
                List<String> roles = getUserRoles(accessToken);
                boolean isBankAgent = roles.contains("bank_agent");
    
                if (keycloakId == null) {
                    return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("status", "error", "message", "UserId could not be extracted"));
                }
    
                Optional<User> userOpt = userRepository.findByKeycloakId(keycloakId);
                if (userOpt.isEmpty()) {
                    return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("status", "error", "message", "User not found in database"));
                }
                User user = userOpt.get();
    
                UserSession session = userSessionRepository.findLatestByUserId(keycloakId)
                .orElseGet(() -> new UserSession(keycloakId, null, null, "DRAFT"));
    
                boolean isLoanApplication = request.getSelectedOffer() != null || request.getTempSessionId() != null;
                if (isLoanApplication) {
                    // Check for tempSessionId
                    if (request.getTempSessionId() != null) {
                        Optional<TempSession> tempSessionOpt = tempSessionRepository.findById(request.getTempSessionId());
                        if (tempSessionOpt.isPresent()) {
                            TempSession tempSession = tempSessionOpt.get();
                            session.mergeFrom(tempSession);
                            tempSessionRepository.deleteByIdWithLogging(request.getTempSessionId());
                        }
                    }
                    // Override with request data if provided
                    if (request.getLoanDetails() != null) {
                        session.setLoanSimulation(objectMapper.writeValueAsString(request.getLoanDetails()));
                    }
                    if (request.getSelectedOffer() != null) {
                        session.setSelectedOffer(objectMapper.writeValueAsString(request.getSelectedOffer()));
                    }
                    session.setApplicationStatus("DRAFT");
                    userSessionRepository.save(session);
                }
    
                Map<String, Object> responseBody = new HashMap<>();
                responseBody.put("status", "success");
                responseBody.put("message", "Login successful");
    
                Map<String, Object> responseDataMap = new HashMap<>();
                responseDataMap.put("access_token", accessToken);
                responseDataMap.put("refresh_token", responseData.get("refresh_token"));
                responseDataMap.put("expires_in", responseData.get("expires_in"));
                responseDataMap.put("userId", keycloakId);
                responseDataMap.put("firstName", user.getFirstName());
                responseDataMap.put("lastName", user.getLastName());
                // NEW: Add roles information to the response
                responseDataMap.put("roles", roles);
                responseDataMap.put("isBankAgent", isBankAgent);
    
                if (isLoanApplication) {
                    responseDataMap.put("isLoanApplication", true);
                    responseDataMap.put("shouldContinueLoan", true);
                    responseDataMap.put("sessionId", session.getId());
                }
    
                responseBody.put("data", responseDataMap);
    
                return ResponseEntity.ok(responseBody);
            }
    
            return ResponseEntity.status(response.getStatusCode())
                .body(Map.of("status", "error", "message", "Login failed"));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("status", "error", "message", "Login failed: " + e.getMessage()));
        }
    }

    @PostMapping("/refresh")
    public ResponseEntity<Map<String, Object>> refresh(@RequestBody Map<String, String> request) {
        try {
            String refreshToken = request.get("refresh_token");
            if (refreshToken == null) {
                return ResponseEntity.badRequest().body(Map.of("status", "error", "message", "Refresh token required"));
            }

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

            MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
            body.add("grant_type", "refresh_token");
            body.add("client_id", clientId);
            body.add("refresh_token", refreshToken);

            HttpEntity<MultiValueMap<String, String>> entity = new HttpEntity<>(body, headers);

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
                        .body(Map.of("status", "error", "message", "Invalid refresh response from Keycloak"));
                }
                return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "data", Map.of(
                        "access_token", responseData.get("access_token"),
                        "refresh_token", responseData.get("refresh_token"),
                        "expires_in", responseData.get("expires_in")
                    )
                ));
            }
            return ResponseEntity.status(response.getStatusCode())
                .body(Map.of("status", "error", "message", "Refresh failed"));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("status", "error", "message", "Refresh failed: " + e.getMessage()));
        }
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody Map<String, String> request) {
        try {
            String email = request.get("email");
            if (email == null || email.trim().isEmpty()) {
                return ResponseEntity.badRequest()
                    .body(Map.of("status", "error", "message", "Email is required"));
            }
    
            // Step 0: if user not in our database, still return success
            if (!userRepository.existsByEmail(email)) {
                return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "message", "If the email exists, password reset instructions have been sent"
                ));
            }
    
            String adminToken = getAdminAccessToken();
    
            // Step 1: Get Keycloak user by email
            HttpHeaders headers = new HttpHeaders();
            headers.setBearerAuth(adminToken);
            HttpEntity<Void> entity = new HttpEntity<>(headers);
    
            ResponseEntity<List<Map<String, Object>>> response = restTemplate.exchange(
                keycloakServerUrl + "/admin/realms/" + realm + "/users?email=" + email,
                HttpMethod.GET,
                entity,
                new ParameterizedTypeReference<List<Map<String, Object>>>() {}
            );
    
            // Safely extract body
            List<Map<String, Object>> users = response.getBody();
            if (users == null || users.isEmpty()) {
                // no Keycloak user found → same success response
                return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "message", "If the email exists, password reset instructions have been sent"
                ));
            }
    
            String userId = String.valueOf(users.get(0).get("id"));
    
            // Step 2: Send reset-email action
            HttpHeaders resetHeaders = new HttpHeaders();
            resetHeaders.setContentType(MediaType.APPLICATION_JSON);
            resetHeaders.setBearerAuth(adminToken);

            // 1) Build the URL with the required query parameters
            String url = UriComponentsBuilder
            .fromUriString(keycloakServerUrl + "/admin/realms/" + realm
                + "/users/" + userId + "/execute-actions-email")
            .queryParam("client_id", clientId)
            .queryParam("redirect_uri", "http://localhost:4200/login?resetSuccess=true")
            .queryParam("lifespan", 300)
            .build()
            .toString();
        

            // 2) The request body is simply a JSON array of action names
            List<String> actions = List.of("UPDATE_PASSWORD");

            // 3) Wrap it in an HttpEntity
            HttpEntity<List<String>> resetEntity = new HttpEntity<>(actions, resetHeaders);

            // 4) Make the PUT call
            ResponseEntity<String> resetResponse = restTemplate.exchange(
                url,
                HttpMethod.PUT,
                resetEntity,
                String.class
            );

            if (resetResponse.getStatusCode().is2xxSuccessful()) {
                return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "message", "Password reset instructions have been sent to your email"
                ));
            }

            // Fallback on error
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("status", "error",
                            "message", "Failed to send password reset email"));

    
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("status", "error",
                             "message", "Password reset request failed: " + e.getMessage()));
        }
    }
    

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody Map<String, String> request) {
        try {
            String token = request.get("token");
            String newPassword = request.get("newPassword");
            
            if (token == null || token.trim().isEmpty()) {
                return ResponseEntity.badRequest()
                    .body(Map.of("status", "error", "message", "Reset token is required"));
            }
            
            if (newPassword == null || newPassword.trim().isEmpty()) {
                return ResponseEntity.badRequest()
                    .body(Map.of("status", "error", "message", "New password is required"));
            }

            // Validate the token by making a request to Keycloak
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

            MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
            body.add("token", token);
            body.add("client_id", clientId);

            HttpEntity<MultiValueMap<String, String>> entity = new HttpEntity<>(body, headers);

            try {
                ResponseEntity<Map<String, Object>> tokenResponse = restTemplate.exchange(
                    keycloakServerUrl + "/realms/" + realm + "/protocol/openid-connect/token/introspect",
                    HttpMethod.POST,
                    entity,
                    new ParameterizedTypeReference<>() {}
                );

                Map<String, Object> responseBody = tokenResponse.getBody();
                if (responseBody == null || !(Boolean)responseBody.getOrDefault("active", false)) {
                    return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("status", "error", "message", "Invalid or expired reset token"));
                }

                String userId = responseBody.get("sub").toString();

                // Get admin token
                String adminToken = getAdminAccessToken();
                
                // Update password
                HttpHeaders resetHeaders = new HttpHeaders();
                resetHeaders.setContentType(MediaType.APPLICATION_JSON);
                resetHeaders.setBearerAuth(adminToken);

                Map<String, Object> passwordPayload = new HashMap<>();
                passwordPayload.put("type", "password");
                passwordPayload.put("value", newPassword);
                passwordPayload.put("temporary", false);

                List<Map<String, Object>> credentials = new ArrayList<>();
                credentials.add(passwordPayload);

                Map<String, Object> userPayload = new HashMap<>();
                userPayload.put("credentials", credentials);

                HttpEntity<Map<String, Object>> resetEntity = new HttpEntity<>(userPayload, resetHeaders);

                ResponseEntity<String> resetResponse = restTemplate.exchange(
                    keycloakServerUrl + "/admin/realms/" + realm + "/users/" + userId,
                    HttpMethod.PUT,
                    resetEntity,
                    String.class
                );

                if (resetResponse.getStatusCode().is2xxSuccessful()) {
                    return ResponseEntity.ok(Map.of(
                        "status", "success",
                        "message", "Password has been reset successfully",
                        "redirectUrl", "http://localhost:4200/login?resetSuccess=true" // Add this

                    ));
                }

                return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("status", "error", "message", "Failed to reset password"));

            } catch (Exception e) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("status", "error", "message", "Invalid or expired reset token"));
            }
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("status", "error", "message", "Password reset failed: " + e.getMessage()));
        }
    }
    
}