package com.example.digibank.controllers;

import com.example.digibank.models.LoanApplication;
import com.example.digibank.models.TempSession;
import com.example.digibank.models.UserSession;
import com.example.digibank.repositories.LoanApplicationRepository;
import com.example.digibank.repositories.TempSessionRepository;
import com.example.digibank.repositories.UserSessionRepository;
import com.example.digibank.services.FileStorageService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import java.nio.file.Path;
import java.nio.file.Paths;
import org.springframework.beans.factory.annotation.Value;

import java.io.IOException;
import org.springframework.util.MimeTypeUtils;
import org.springframework.http.MediaTypeFactory;

@RestController
@RequestMapping("/api/loan-applications")
public class LoanApplicationController {
    private static final Logger log = LoggerFactory.getLogger(LoanApplicationController.class);
    private final UserSessionRepository userSessionRepository;
    private final LoanApplicationRepository applicationRepository;
    private final TempSessionRepository tempSessionRepository;
    private final ObjectMapper objectMapper;
    private final FileStorageService fileStorageService;
    @Value("${file.upload-dir}")
    private String uploadDirectory;

    public LoanApplicationController(
            UserSessionRepository userSessionRepository,
            LoanApplicationRepository applicationRepository,
            TempSessionRepository tempSessionRepository,
            ObjectMapper objectMapper,
            FileStorageService fileStorageService

            
    ) {
        this.userSessionRepository = userSessionRepository;
        this.applicationRepository = applicationRepository;
        this.tempSessionRepository = tempSessionRepository;
        this.objectMapper = objectMapper;
        this.fileStorageService = fileStorageService;
    }

    private String getAuthenticatedUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth.getPrincipal().equals("anonymousUser")) {
            throw new IllegalStateException("User not authenticated");
        }
        return auth.getName(); // Keycloak user ID
    }

    @PostMapping("/save-temp-context")
    public ResponseEntity<Map<String, Object>> saveTempContext(
            @RequestBody Map<String, Object> contextData
    ) {
        log.info("Received save-temp-context request with data: {}", 
                 contextData.keySet().stream().collect(Collectors.joining(", ")));
        
        try {
            // Extract tempSessionId with fallback
            String tempSessionId = null;
            if (contextData.get("tempSessionId") != null) {
                tempSessionId = String.valueOf(contextData.get("tempSessionId"));
            }
            
            if (tempSessionId == null || tempSessionId.isEmpty()) {
                // Generate a random session ID if none provided
                tempSessionId = "temp_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
                log.info("Generated new tempSessionId: {}", tempSessionId);
            }
            
            // Extract and clean loanSimulation data
            Map<String, Object> loanSimulationMap = new HashMap<>();
            if (contextData.get("loanSimulation") != null) {
                try {
                    if (contextData.get("loanSimulation") instanceof Map) {
                        @SuppressWarnings("unchecked")
                        Map<String, Object> map = (Map<String, Object>) contextData.get("loanSimulation");
                        loanSimulationMap = new HashMap<>(map);
                    } else if (contextData.get("loanSimulation") instanceof String) {
                        String json = (String) contextData.get("loanSimulation");
                        loanSimulationMap = objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
                    } else {
                        String json = objectMapper.writeValueAsString(contextData.get("loanSimulation"));
                        loanSimulationMap = objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
                    }
                } catch (Exception e) {
                    log.warn("Error parsing loanSimulation, using empty map", e);
                    // Continue with empty map
                }
            }
            
            // Extract and clean selectedOffer data
            Map<String, Object> offerMap = new HashMap<>();
            if (contextData.get("selectedOffer") != null) {
                try {
                    if (contextData.get("selectedOffer") instanceof Map) {
                        @SuppressWarnings("unchecked")
                        Map<String, Object> map = (Map<String, Object>) contextData.get("selectedOffer");
                        offerMap = new HashMap<>(map); 
                    } else if (contextData.get("selectedOffer") instanceof String) {
                        String json = (String) contextData.get("selectedOffer");
                        offerMap = objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
                    } else {
                        String json = objectMapper.writeValueAsString(contextData.get("selectedOffer"));
                        offerMap = objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
                    }
                    
                    // Ensure required fields exist with proper types
                    offerMap.put("interestRate", getDoubleValue(offerMap.get("interestRate"), 0.0));
                    offerMap.put("loanAmount", getDoubleValue(offerMap.get("loanAmount"), 0.0));
                    offerMap.put("monthlyPayment", getDoubleValue(offerMap.get("monthlyPayment"), 0.0));
                    offerMap.put("repaymentPeriod", getIntValue(offerMap.get("repaymentPeriod"), 0));
                    offerMap.put("totalRepayment", getDoubleValue(offerMap.get("totalRepayment"), 0.0));
                    offerMap.put("bankName", offerMap.getOrDefault("bankName", "").toString());
                    
                } catch (Exception e) {
                    log.warn("Error parsing selectedOffer, using default values", e);
                    // Set default values
                    offerMap = new HashMap<>();
                    offerMap.put("interestRate", 0.0);
                    offerMap.put("loanAmount", 0.0);
                    offerMap.put("monthlyPayment", 0.0);
                    offerMap.put("repaymentPeriod", 0);
                    offerMap.put("totalRepayment", 0.0);
                    offerMap.put("bankName", "");
                }
            } else {
                log.error("Missing selectedOffer in request");
                return ResponseEntity.badRequest().body(Map.of(
                        "status", "error",
                        "message", "Missing selectedOffer data"
                ));
            }
            
            // Convert to JSON strings
            String loanSimulationJson;
            String selectedOfferJson;
            
            try {
                loanSimulationJson = objectMapper.writeValueAsString(loanSimulationMap);
                selectedOfferJson = objectMapper.writeValueAsString(offerMap);
            } catch (Exception e) {
                log.error("Failed to serialize data to JSON", e);
                return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                        "status", "error",
                        "message", "Failed to process data: " + e.getMessage()
                ));
            }
            
            // Create or update TempSession
            TempSession tempSession = new TempSession();
            tempSession.setId(tempSessionId);
            tempSession.setLoanSimulation(loanSimulationJson);
            tempSession.setSelectedOffer(selectedOfferJson);
            tempSession.setCreatedAt(new Date());
            
            // Set expiration to 24 hours from now
            Calendar calendar = Calendar.getInstance();
            calendar.add(Calendar.HOUR, 24);
            tempSession.setExpiresAt(calendar.getTime());
            
            try {
                // Save with exception handling
                TempSession savedSession = tempSessionRepository.save(tempSession);
                log.info("Successfully saved TempSession with ID: {}", savedSession.getId());
                
                return ResponseEntity.ok(Map.of(
                        "status", "success",
                        "message", "Temporary context saved successfully",
                        "tempSessionId", tempSessionId
                ));
            } catch (Exception e) {
                log.error("Database error while saving TempSession", e);
                return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                        "status", "error",
                        "message", "Database error: " + e.getMessage(),
                        "error_details", e.getClass().getName()
                ));
            }
        } catch (Exception e) {
            log.error("Unexpected error in saveTempContext", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "status", "error",
                    "message", "Server error: " + e.getMessage()
            ));
        }
    }
    
    // Helper methods for type conversion
    private Double getDoubleValue(Object value, Double defaultValue) {
        if (value == null) {
            return defaultValue;
        }
        
        try {
            if (value instanceof Number) {
                return ((Number) value).doubleValue();
            } else if (value instanceof String) {
                return Double.parseDouble((String) value);
            }
        } catch (Exception e) {
            log.warn("Failed to convert {} to Double, using default {}", value, defaultValue);
        }
        
        return defaultValue;
    }
    
    private Integer getIntValue(Object value, Integer defaultValue) {
        if (value == null) {
            return defaultValue;
        }
        
        try {
            if (value instanceof Number) {
                return ((Number) value).intValue();
            } else if (value instanceof String) {
                return Integer.parseInt((String) value);
            }
        } catch (Exception e) {
            log.warn("Failed to convert {} to Integer, using default {}", value, defaultValue);
        }
        
        return defaultValue;
    }
    @PostMapping("/save-context")
    public ResponseEntity<Map<String, Object>> saveLoanContext(
            @RequestBody Map<String, Object> contextData
    ) {
        log.info("Received save-context payload: {}", contextData);
        try {
            String userId = (String) contextData.get("userId");
            String tempSessionId = (String) contextData.get("tempSessionId");
            Object loanSimulation = contextData.get("loanSimulation");
            Object selectedOffer = contextData.get("selectedOffer");
            String status = (String) contextData.get("status");
            String createdAtStr = (String) contextData.get("createdAt");
    
            // Validate inputs
            if (userId == null || userId.isEmpty()) {
                log.error("Missing userId");
                return ResponseEntity.badRequest().body(Map.of(
                        "status", "error",
                        "message", "Missing userId"
                ));
            }
            if (loanSimulation == null || selectedOffer == null || status == null || createdAtStr == null) {
                log.error("Missing required fields: loanSimulation={}, selectedOffer={}, status={}, createdAt={}",
                        loanSimulation, selectedOffer, status, createdAtStr);
                return ResponseEntity.badRequest().body(Map.of(
                        "status", "error",
                        "message", "Missing required fields"
                ));
            }
    
            // Validate selectedOffer fields
            Map<String, Object> offerMap;
            try {
                offerMap = objectMapper.readValue(objectMapper.writeValueAsString(selectedOffer), Map.class);
                if (!offerMap.containsKey("interestRate") || !offerMap.containsKey("loanAmount") ||
                    !offerMap.containsKey("monthlyPayment") || !offerMap.containsKey("repaymentPeriod") ||
                    !offerMap.containsKey("totalRepayment") || !offerMap.containsKey("bankName")) {
                    log.error("selectedOffer missing required fields: {}", offerMap);
                    return ResponseEntity.badRequest().body(Map.of(
                            "status", "error",
                            "message", "selectedOffer missing required fields"
                    ));
                }
            } catch (Exception e) {
                log.error("Invalid selectedOffer format", e);
                return ResponseEntity.badRequest().body(Map.of(
                        "status", "error",
                        "message", "Invalid selectedOffer format"
                ));
            }
    
            // Handle TempSession if present
            TempSession tempSession = null;
            if (tempSessionId != null && !tempSessionId.isEmpty()) {
                log.info("Querying TempSession with id: {}", tempSessionId);
                Optional<TempSession> tempSessionOpt = tempSessionRepository.findById(tempSessionId);
                if (tempSessionOpt.isEmpty()) {
                    log.warn("No temp session found for tempSessionId: {} for userId: {}", tempSessionId, userId);
                    log.info("Continuing without temp session as we have the data in the request body");
                    // Instead of returning error, we'll continue without the temp session
                    // since we already have the data in the request
                } else {
                    tempSession = tempSessionOpt.get();
                    log.info("Found TempSession with id: {}, createdAt: {}, expiresAt: {}", 
                            tempSession.getId(), tempSession.getCreatedAt(), tempSession.getExpiresAt());
                }
            }
    
            // Save UserSession
            UserSession userSession = new UserSession();
            userSession.setUserId(userId);
            userSession.setLoanSimulation(objectMapper.writeValueAsString(loanSimulation));
            userSession.setSelectedOffer(objectMapper.writeValueAsString(selectedOffer));
            userSession.setApplicationStatus(status);
            userSession.setCreatedAt(LocalDateTime.parse(createdAtStr, DateTimeFormatter.ISO_DATE_TIME));
            userSessionRepository.save(userSession);
            log.info("Saved UserSession for userId: {}", userId);
    
            // Save LoanApplication
            LoanApplication loanApplication = new LoanApplication();
            loanApplication.setUserId(userId);
            loanApplication.setSimulationData(objectMapper.writeValueAsString(loanSimulation));
            loanApplication.setOfferData(objectMapper.writeValueAsString(selectedOffer));
            loanApplication.setStatus(status);
            loanApplication.setSubmissionDate(LocalDateTime.now());
            // Set offer fields from selectedOffer
            loanApplication.setInterestRate(((Number) offerMap.get("interestRate")).doubleValue());
            loanApplication.setLoanAmount(((Number) offerMap.get("loanAmount")).doubleValue());
            loanApplication.setMonthlyPayment(((Number) offerMap.get("monthlyPayment")).doubleValue());
            loanApplication.setRepaymentPeriod(((Number) offerMap.get("repaymentPeriod")).intValue());
            loanApplication.setTotalRepayment(((Number) offerMap.get("totalRepayment")).doubleValue());
            loanApplication.setBankName((String) offerMap.get("bankName"));
            applicationRepository.save(loanApplication);
            log.info("Saved LoanApplication for userId: {}", userId);
    
            // Delete TempSession if it exists
            if (tempSession != null) {
                log.info("Deleting TempSession with id: {}", tempSessionId);
                tempSessionRepository.deleteById(tempSessionId);
                Optional<TempSession> deletedCheck = tempSessionRepository.findById(tempSessionId);
                if (deletedCheck.isEmpty()) {
                    log.info("Confirmed TempSession deleted for id: {}", tempSessionId);
                } else {
                    log.warn("TempSession still exists after delete for id: {}", tempSessionId);
                }
            }
    
            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "sessionId", userSession.getId(),
                    "message", "Context saved successfully"
            ));
        } catch (Exception e) {
            log.error("Failed to save context", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "status", "error",
                    "message", "Failed to save context: " + e.getMessage()
            ));
        }
    }
    @GetMapping("/context")
    public ResponseEntity<Map<String, Object>> getLoanContext() {
        try {
            String userId = getAuthenticatedUserId();
            Optional<UserSession> sessionOpt = userSessionRepository.findTopByUserIdOrderByCreatedAtDesc(userId);
            if (sessionOpt.isEmpty()) {
                return ResponseEntity.ok(Map.of(
                        "status", "success",
                        "data", Map.of()
                ));
            }

            UserSession session = sessionOpt.get();
            Map<String, Object> responseData = new HashMap<>();
            responseData.put("sessionId", session.getId());

            if (session.getLoanSimulation() != null && !session.getLoanSimulation().isEmpty()) {
                try {
                    responseData.put("loanSimulation", objectMapper.readValue(session.getLoanSimulation(), Object.class));
                } catch (Exception e) {
                    log.error("Error parsing loan simulation for userId: {}", userId, e);
                    responseData.put("loanSimulation", Map.of());
                }
            } else {
                responseData.put("loanSimulation", Map.of());
            }

            if (session.getSelectedOffer() != null && !session.getSelectedOffer().isEmpty()) {
                try {
                    responseData.put("selectedOffer", objectMapper.readValue(session.getSelectedOffer(), Object.class));
                } catch (Exception e) {
                    log.error("Error parsing selected offer for userId: {}", userId, e);
                    responseData.put("selectedOffer", Map.of());
                }
            } else {
                responseData.put("selectedOffer", Map.of());
            }

            if (session.getStepData() != null && !session.getStepData().isEmpty()) {
                try {
                    responseData.put("stepData", objectMapper.readValue(session.getStepData(), Map.class));
                } catch (Exception e) {
                    log.error("Error parsing step data for userId: {}", userId, e);
                    responseData.put("stepData", Map.of());
                }
            } else {
                responseData.put("stepData", Map.of());
            }

            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "data", responseData
            ));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "status", "error",
                    "message", "User not authenticated"
            ));
        } catch (Exception e) {
            log.error("Error loading loan context", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "status", "error",
                    "message", "Failed to load context: " + e.getMessage()
            ));
        }
    }

    @GetMapping("/summary")
    public ResponseEntity<Map<String, Object>> getApplicationSummary() {
        try {
            final String userId = getAuthenticatedUserId();
            Optional<UserSession> sessionOpt = userSessionRepository.findTopByUserIdOrderByCreatedAtDesc(userId);
            if (sessionOpt.isEmpty()) {
                log.warn("No active session found for userId: {}", userId);
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
                        "status", "error",
                        "message", "No active session found"
                ));
            }

            UserSession session = sessionOpt.get();
            Map<String, Object> summary = new HashMap<>();

            // Add loanSimulation
            if (session.getLoanSimulation() != null && !session.getLoanSimulation().isEmpty()) {
                try {
                    summary.put("loanSimulation", objectMapper.readValue(session.getLoanSimulation(), Object.class));
                } catch (Exception e) {
                    log.error("Error parsing loanSimulation for userId: {}", userId, e);
                    summary.put("loanSimulation", new HashMap<>());
                }
            } else {
                log.warn("No loanSimulation for userId: {}", userId);
                summary.put("loanSimulation", new HashMap<>());
            }

            // Add selectedOffer
            if (session.getSelectedOffer() != null && !session.getSelectedOffer().isEmpty()) {
                try {
                    summary.put("selectedOffer", objectMapper.readValue(session.getSelectedOffer(), Object.class));
                } catch (Exception e) {
                    log.error("Error parsing selectedOffer for userId: {}", userId, e);
                    summary.put("selectedOffer", new HashMap<>());
                }
            } else {
                log.warn("No selectedOffer for userId: {}", userId);
                summary.put("selectedOffer", new HashMap<>());
            }

            // Add stepData and documents
            List<Map<String, String>> documents = new ArrayList<>();
            if (session.getStepData() != null && !session.getStepData().isEmpty()) {
                try {
                    Map<String, Object> stepData = objectMapper.readValue(session.getStepData(), Map.class);
                    summary.put("stepData", stepData);

                    String[] documentTypes = {"idCardMetadata", "payslipMetadata", "bankStatementMetadata"};
                    for (String docType : documentTypes) {
                        int stepNumber = docType.equals("idCardMetadata") ? 1 : docType.equals("payslipMetadata") ? 2 : 3;
                        Map<String, Object> step = (Map<String, Object>) stepData.get("step" + stepNumber);
                        if (step != null && step.containsKey(docType)) {
                            Map<String, Object> metadata = (Map<String, Object>) step.get(docType);
                            if (metadata != null && metadata.containsKey("fileName") && metadata.containsKey("fileUrl")) {
                                documents.add(Map.of(
                                        "type", docType.replace("Metadata", ""),
                                        "fileName", metadata.get("fileName").toString(),
                                        "fileUrl", metadata.get("fileUrl").toString(),
                                        "originalName", metadata.get("originalName") != null ? metadata.get("originalName").toString() : metadata.get("fileName").toString(),
                                        "uploadedAt", metadata.getOrDefault("uploadDate", "").toString()
                                ));
                            }
                        }
                    }
                } catch (Exception e) {
                    log.error("Error parsing stepData for userId: {}, stepData: {}", userId, session.getStepData(), e);
                    summary.put("stepData", new HashMap<>());
                }
            } else {
                log.warn("No stepData for userId: {}", userId);
                summary.put("stepData", new HashMap<>());
            }
            summary.put("documents", documents);

            log.info("Summary fetched for userId: {}, selectedOffer: {}, documents: {}", 
                     userId, session.getSelectedOffer() != null ? session.getSelectedOffer() : "{}", documents.size());
            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "data", summary
            ));
        } catch (IllegalStateException e) {
            log.error("Authentication error for summary", e);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "status", "error",
                    "message", "User not authenticated"
            ));
        } catch (Exception e) {
            log.error("Error fetching summary for userId: unknown", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "status", "error",
                    "message", "Failed to fetch summary: " + e.getMessage()
            ));
        }
    }

    @PostMapping({"/save-draft/{stepNumber}", "/save-step/{stepNumber}"})
    public ResponseEntity<?> saveDraft(
            @PathVariable int stepNumber,
            @RequestBody Map<String, Object> draftData
    ) {
        try {
            final String userId = getAuthenticatedUserId();
            log.info("Saving draft for userId: {}, step: {}", userId, stepNumber);

            if (stepNumber < 1 || stepNumber > 3) {
                return ResponseEntity.badRequest().body(Map.of(
                        "status", "error",
                        "message", "Invalid step number"
                ));
            }

            // Validate draftData
            Object stepPayload = draftData.get("step" + stepNumber) != null ? draftData.get("step" + stepNumber) : draftData;
            if (stepPayload == null) {
                log.error("Missing step data for userId: {}, step: {}", userId, stepNumber);
                return ResponseEntity.badRequest().body(Map.of(
                        "status", "error",
                        "message", "Missing step data"
                ));
            }

            // Get or create UserSession
            UserSession session = userSessionRepository.findTopByUserIdOrderByCreatedAtDesc(userId)
                    .orElseGet(() -> {
                        UserSession newSession = new UserSession();
                        newSession.setUserId(userId);
                        newSession.setApplicationStatus("DRAFT");
                        newSession.setCreatedAt(LocalDateTime.now());
                        return newSession;
                    });

            // Handle selectedOffer if provided
            if (draftData.containsKey("selectedOffer") && draftData.get("selectedOffer") != null) {
                try {
                    Map<String, Object> selectedOffer = objectMapper.readValue(
                            objectMapper.writeValueAsString(draftData.get("selectedOffer")), Map.class);
                    if (!selectedOffer.containsKey("loanAmount") || !selectedOffer.containsKey("interestRate") ||
                        !selectedOffer.containsKey("repaymentPeriod") || !selectedOffer.containsKey("monthlyPayment") ||
                        !selectedOffer.containsKey("totalRepayment") || !selectedOffer.containsKey("bankName")) {
                        log.warn("Invalid selectedOffer in draftData for userId: {}, step: {}", userId, stepNumber);
                    } else {
                        String selectedOfferJson = objectMapper.writeValueAsString(selectedOffer);
                        session.setSelectedOffer(selectedOfferJson);
                        log.info("Updated selectedOffer for userId: {} from draftData: {}", userId, selectedOfferJson);
                    }
                } catch (Exception e) {
                    log.error("Failed to parse selectedOffer from draftData for userId: {}, step: {}", userId, stepNumber, e);
                }
            } else if (session.getSelectedOffer() == null || session.getSelectedOffer().equals("{}")) {
                log.warn("No selected offer found for userId: {} in saveDraft step {}", userId, stepNumber);
            }

            // Update stepData
            Map<String, Object> existingStepData = session.getStepData() != null && !session.getStepData().isEmpty()
                    ? objectMapper.readValue(session.getStepData(), Map.class)
                    : new HashMap<>();
            existingStepData.put("step" + stepNumber, stepPayload);
            String updatedStepData = objectMapper.writeValueAsString(existingStepData);
            session.setStepData(updatedStepData);
            session.setCurrentStep(stepNumber);
            session.setUpdatedAt(LocalDateTime.now());
            log.debug("Saving UserSession stepData for userId: {}, step: {}, stepData: {}", userId, stepNumber, updatedStepData);
            UserSession savedSession = userSessionRepository.save(session);
            log.debug("UserSession saved for userId: {}, sessionId: {}", userId, savedSession.getId());

            // Update LoanApplication
            LoanApplication loanApplication = applicationRepository.findTopByUserIdOrderByIdDesc(userId)
                    .orElseGet(() -> {
                        LoanApplication newApp = new LoanApplication();
                        newApp.setUserId(userId);
                        newApp.setKeycloakId(userId);
                        newApp.setStatus("DRAFT");
                        return newApp;
                    });
            loanApplication.setStepData(updatedStepData);
            loanApplication.setCurrentStep(stepNumber);

            // Sync selectedOffer to LoanApplication
            if (session.getSelectedOffer() != null && !session.getSelectedOffer().equals("{}")) {
                try {
                    Map<String, Object> selectedOffer = objectMapper.readValue(session.getSelectedOffer(), Map.class);
                    loanApplication.setOfferData(session.getSelectedOffer());
                    loanApplication.setInterestRate(((Number) selectedOffer.get("interestRate")).doubleValue());
                    loanApplication.setLoanAmount(((Number) selectedOffer.get("loanAmount")).doubleValue());
                    loanApplication.setMonthlyPayment(((Number) selectedOffer.get("monthlyPayment")).doubleValue());
                    loanApplication.setRepaymentPeriod((Integer) selectedOffer.get("repaymentPeriod"));
                    loanApplication.setTotalRepayment(((Number) selectedOffer.get("totalRepayment")).doubleValue());
                    loanApplication.setBankName((String) selectedOffer.get("bankName"));
                } catch (Exception e) {
                    log.error("Failed to parse selectedOffer for userId: {} in saveDraft", userId, e);
                }
            } else {
                log.warn("No selected offer found for userId: {} in saveDraft", userId);
            }

            // Set userName and userEmail from step1
            Map<String, Object> step1Data = (Map<String, Object>) existingStepData.get("step1");
            if (step1Data != null) {
                loanApplication.setUserName((String) step1Data.get("fullName"));
                loanApplication.setUserEmail((String) step1Data.get("email"));
            }

            log.debug("Saving LoanApplication for userId: {}, step: {}", userId, stepNumber);
            applicationRepository.save(loanApplication);
            log.debug("LoanApplication saved for userId: {}", userId);

            log.info("Draft saved for sessionId: {}, step: {}", savedSession.getId(), stepNumber);
            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "message", "Draft saved successfully",
                    "sessionId", savedSession.getId(),
                    "currentStep", stepNumber
            ));
        } catch (IllegalStateException e) {
            log.error("Authentication error for save-draft step: {}", stepNumber, e);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "status", "error",
                    "message", "User not authenticated"
            ));
        } catch (Exception e) {
            log.error("Error saving draft for userId: unknown, step: {}", stepNumber, e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "status", "error",
                    "message", "Failed to save draft: " + e.getMessage()
            ));
        }
    }

    @PostMapping("/upload-id")
    public ResponseEntity<?> uploadIdCard(@RequestParam("file") MultipartFile file) {
        try {
            final String userId = getAuthenticatedUserId();
            String fileUrl = fileStorageService.store(file);
            log.debug("Stored ID card file for userId: {}, fileUrl: {}", userId, fileUrl);

            // Get or create UserSession
            UserSession session = userSessionRepository.findTopByUserIdOrderByCreatedAtDesc(userId)
                    .orElseGet(() -> {
                        UserSession newSession = new UserSession();
                        newSession.setUserId(userId);
                        newSession.setApplicationStatus("DRAFT");
                        newSession.setCreatedAt(LocalDateTime.now());
                        return newSession;
                    });

            // Ensure userId is set
            if (session.getUserId() == null) {
                session.setUserId(userId);
                log.warn("UserId was null for session, set to: {}", userId);
            }

            // Update stepData with idCardMetadata
            Map<String, Object> stepData = session.getStepData() != null && !session.getStepData().isEmpty()
                    ? objectMapper.readValue(session.getStepData(), Map.class)
                    : new HashMap<>();
            Map<String, Object> step1Data = (Map<String, Object>) stepData.getOrDefault("step1", new HashMap<>());
            Map<String, Object> idCardMetadata = new HashMap<>();
            idCardMetadata.put("fileName", file.getOriginalFilename());
            idCardMetadata.put("fileUrl", fileUrl);
            idCardMetadata.put("originalName", file.getOriginalFilename());
            idCardMetadata.put("uploadDate", Instant.now().toString());
            idCardMetadata.put("uploadedAt", Instant.now().toString());
            step1Data.put("idCardMetadata", idCardMetadata);
            stepData.put("step1", step1Data);
            String updatedStepData = objectMapper.writeValueAsString(stepData);
            session.setStepData(updatedStepData);
            session.setCurrentStep(1);
            session.setUpdatedAt(LocalDateTime.now());

            log.debug("Saving UserSession with idCardMetadata for userId: {}, stepData: {}", userId, updatedStepData);
            userSessionRepository.save(session);

            // Update LoanApplication
            LoanApplication loanApplication = applicationRepository.findTopByUserIdOrderByIdDesc(userId)
                    .orElseGet(() -> {
                        LoanApplication newApp = new LoanApplication();
                        newApp.setUserId(userId);
                        newApp.setKeycloakId(userId);
                        newApp.setStatus("DRAFT");
                        return newApp;
                    });
            loanApplication.setStepData(updatedStepData);
            loanApplication.setCurrentStep(1);

            // Sync selectedOffer
            if (session.getSelectedOffer() != null && !session.getSelectedOffer().equals("{}")) {
                try {
                    Map<String, Object> selectedOffer = objectMapper.readValue(session.getSelectedOffer(), Map.class);
                    loanApplication.setOfferData(session.getSelectedOffer());
                    loanApplication.setInterestRate(((Number) selectedOffer.get("interestRate")).doubleValue());
                    loanApplication.setLoanAmount(((Number) selectedOffer.get("loanAmount")).doubleValue());
                    loanApplication.setMonthlyPayment(((Number) selectedOffer.get("monthlyPayment")).doubleValue());
                    loanApplication.setRepaymentPeriod((Integer) selectedOffer.get("repaymentPeriod"));
                    loanApplication.setTotalRepayment(((Number) selectedOffer.get("totalRepayment")).doubleValue());
                    loanApplication.setBankName((String) selectedOffer.get("bankName"));
                } catch (Exception e) {
                    log.error("Failed to parse selectedOffer for userId: {} in upload-id", userId, e);
                }
            } else {
                log.warn("No selected offer found for userId: {} in upload-id", userId);
            }

            log.debug("Saving LoanApplication for userId: {}", userId);
            applicationRepository.save(loanApplication);
            log.debug("LoanApplication saved for userId: {}", userId);

            log.info("ID card uploaded for userId: {}, fileUrl: {}", userId, fileUrl);
            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "message", "ID card uploaded successfully",
                    "fileUrl", fileUrl
            ));
        } catch (IllegalStateException e) {
            log.error("Authentication error during ID card upload", e);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "status", "error",
                    "message", "User not authenticated"
            ));
        } catch (Exception e) {
            log.error("Error uploading ID card for userId: unknown", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "status", "error",
                    "message", "Failed to upload ID card: " + e.getMessage()
            ));
        }
    }

    @PostMapping("/upload-doc")
    public ResponseEntity<?> uploadDocument(
            @RequestParam("file") MultipartFile file,
            @RequestParam("docType") String docType
    ) {
        try {
            final String userId = getAuthenticatedUserId();
            if (docType == null || docType.trim().isEmpty() || !List.of("payslip", "bankStatement").contains(docType)) {
                log.error("Invalid or missing docType for userId: {}. Provided: {}", userId, docType);
                return ResponseEntity.badRequest().body(Map.of(
                        "status", "error",
                        "message", "Invalid or missing docType. Must be 'payslip' or 'bankStatement'"
                ));
            }

            String fileUrl = fileStorageService.store(file);
            log.debug("Stored document file for userId: {}, docType: {}, fileUrl: {}", userId, docType, fileUrl);

            // Get or create UserSession
            UserSession session = userSessionRepository.findTopByUserIdOrderByCreatedAtDesc(userId)
                    .orElseGet(() -> {
                        UserSession newSession = new UserSession();
                        newSession.setUserId(userId);
                        newSession.setApplicationStatus("DRAFT");
                        newSession.setCreatedAt(LocalDateTime.now());
                        return newSession;
                    });

            // Ensure userId is set
            if (session.getUserId() == null) {
                session.setUserId(userId);
                log.warn("UserId was null for session, set to: {}", userId);
            }

            // Update stepData with document metadata
            Map<String, Object> stepData = session.getStepData() != null && !session.getStepData().isEmpty()
                    ? objectMapper.readValue(session.getStepData(), Map.class)
                    : new HashMap<>();
            int stepNumber = docType.equals("payslip") ? 2 : 3;
            Map<String, Object> stepDataForStep = (Map<String, Object>) stepData.getOrDefault("step" + stepNumber, new HashMap<>());
            Map<String, Object> docMetadata = new HashMap<>();
            docMetadata.put("fileName", file.getOriginalFilename());
            docMetadata.put("fileUrl", fileUrl);
            docMetadata.put("originalName", file.getOriginalFilename());
            docMetadata.put("uploadDate", Instant.now().toString());
            docMetadata.put("uploadedAt", Instant.now().toString());
            stepDataForStep.put(docType + "Metadata", docMetadata);
            stepData.put("step" + stepNumber, stepDataForStep);
            String updatedStepData = objectMapper.writeValueAsString(stepData);
            session.setStepData(updatedStepData);
            session.setCurrentStep(stepNumber);
            session.setUpdatedAt(LocalDateTime.now());

            log.debug("Saving UserSession with {}Metadata for userId: {}, stepData: {}", docType, userId, updatedStepData);
            userSessionRepository.save(session);

            // Update LoanApplication
            LoanApplication loanApplication = applicationRepository.findTopByUserIdOrderByIdDesc(userId)
                    .orElseGet(() -> {
                        LoanApplication newApp = new LoanApplication();
                        newApp.setUserId(userId);
                        newApp.setKeycloakId(userId);
                        newApp.setStatus("DRAFT");
                        return newApp;
                    });
            loanApplication.setStepData(updatedStepData);
            loanApplication.setCurrentStep(stepNumber);

            // Sync selectedOffer
            if (session.getSelectedOffer() != null && !session.getSelectedOffer().equals("{}")) {
                try {
                    Map<String, Object> selectedOffer = objectMapper.readValue(session.getSelectedOffer(), Map.class);
                    loanApplication.setOfferData(session.getSelectedOffer());
                    loanApplication.setInterestRate(((Number) selectedOffer.get("interestRate")).doubleValue());
                    loanApplication.setLoanAmount(((Number) selectedOffer.get("loanAmount")).doubleValue());
                    loanApplication.setMonthlyPayment(((Number) selectedOffer.get("monthlyPayment")).doubleValue());
                    loanApplication.setRepaymentPeriod((Integer) selectedOffer.get("repaymentPeriod"));
                    loanApplication.setTotalRepayment(((Number) selectedOffer.get("totalRepayment")).doubleValue());
                    loanApplication.setBankName((String) selectedOffer.get("bankName"));
                } catch (Exception e) {
                    log.error("Failed to parse selectedOffer for userId: {} in upload-doc", userId, e);
                }
            } else {
                log.warn("No selected offer found for userId: {} in upload-doc", userId);
            }

            log.debug("Saving LoanApplication for userId: {}, step: {}", userId, stepNumber);
            applicationRepository.save(loanApplication);
            log.debug("LoanApplication saved for userId: {}", userId);

            log.info("Document uploaded for userId: {}, docType: {}, fileUrl: {}", userId, docType, fileUrl);
            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "message", "Document uploaded successfully",
                    "fileUrl", fileUrl
            ));
        } catch (IllegalStateException e) {
            log.error("Authentication error during document upload for docType: {}", docType, e);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "status", "error",
                    "message", "User not authenticated"
            ));
        } catch (Exception e) {
            log.error("Error uploading document for userId: unknown, docType: {}", docType, e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "status", "error",
                    "message", "Failed to upload document: " + e.getMessage()
            ));
        }
    }

    @GetMapping("/documents")
    public ResponseEntity<?> getUploadedDocuments() {
        try {
            final String userId = getAuthenticatedUserId();
            Optional<LoanApplication> applicationOpt = applicationRepository.findTopByUserIdOrderByIdDesc(userId);
            if (applicationOpt.isEmpty()) {
                log.info("No loan application found for userId: {}", userId);
                return ResponseEntity.ok(Collections.emptyList());
            }

            LoanApplication latestApplication = applicationOpt.get();
            String stepDataJson = latestApplication.getStepData();
            if (stepDataJson == null || stepDataJson.isEmpty()) {
                log.info("No stepData found for userId: {}", userId);
                return ResponseEntity.ok(Collections.emptyList());
            }

            Map<String, Object> stepData;
            try {
                stepData = objectMapper.readValue(stepDataJson, Map.class);
            } catch (Exception e) {
                log.error("Failed to parse stepData for userId: {}", userId, e);
                return ResponseEntity.ok(Collections.emptyList());
            }

            List<Map<String, String>> documents = new ArrayList<>();
            String[] documentTypes = {"idCardMetadata", "payslipMetadata", "bankStatementMetadata"};
            for (String docType : documentTypes) {
                int stepNumber = docType.equals("idCardMetadata") ? 1 : docType.equals("payslipMetadata") ? 2 : 3;
                Map<String, Object> step = (Map<String, Object>) stepData.get("step" + stepNumber);
                if (step != null && step.containsKey(docType)) {
                    Map<String, Object> metadata = (Map<String, Object>) step.get(docType);
                    if (metadata != null && metadata.containsKey("fileName") && metadata.containsKey("fileUrl")) {
                        documents.add(Map.of(
                                "type", docType.replace("Metadata", ""),
                                "fileName", metadata.get("fileName").toString(),
                                "fileUrl", metadata.get("fileUrl").toString(),
                                "originalName", metadata.get("originalName") != null ? metadata.get("originalName").toString() : metadata.get("fileName").toString(),
                                "uploadedAt", metadata.getOrDefault("uploadDate", "").toString()
                        ));
                    }
                }
            }

            log.info("Documents retrieved for userId: {}, count: {}", userId, documents.size());
            return ResponseEntity.ok(documents);
        } catch (IllegalStateException e) {
            log.error("Authentication error during document retrieval", e);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "status", "error",
                    "message", "User not authenticated"
            ));
        } catch (Exception e) {
            log.error("Failed to load documents for userId: unknown", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "status", "error",
                    "message", "Failed to load documents: " + e.getMessage()
            ));
        }
    }

    @PostMapping("/submit")
    public ResponseEntity<?> submitApplication(@RequestBody Map<String, Object> applicationData) {
        try {
            final String userId = getAuthenticatedUserId();
            UserSession session = userSessionRepository.findTopByUserIdOrderByCreatedAtDesc(userId)
                    .orElseThrow(() -> new IllegalStateException("No active session found for user"));

            // Ensure userId is set
            if (session.getUserId() == null) {
                session.setUserId(userId);
                log.warn("UserId was null for session, set to: {}", userId);
                userSessionRepository.save(session);
            }

            session.setApplicationStatus("SUBMITTED");
            Map<String, Object> existingStepData = session.getStepData() != null && !session.getStepData().isEmpty()
                    ? objectMapper.readValue(session.getStepData(), Map.class)
                    : new HashMap<>();
            String updatedStepData = objectMapper.writeValueAsString(existingStepData);
            session.setStepData(updatedStepData);
            session.setUpdatedAt(LocalDateTime.now());
            userSessionRepository.save(session);

            LoanApplication loanApplication = applicationRepository.findTopByUserIdOrderByIdDesc(userId)
                    .orElseGet(() -> {
                        LoanApplication newApp = new LoanApplication();
                        newApp.setUserId(userId);
                        newApp.setKeycloakId(userId);
                        return newApp;
                    });

            loanApplication.setStatus("SUBMITTED");
            loanApplication.setApplicationData(objectMapper.writeValueAsString(applicationData));
            loanApplication.setSubmissionDate(LocalDateTime.now());
            loanApplication.setStepData(updatedStepData);

            Map<String, Object> step1Data = (Map<String, Object>) existingStepData.get("step1");
            if (step1Data != null) {
                loanApplication.setUserName((String) step1Data.get("fullName"));
                loanApplication.setUserEmail((String) step1Data.get("email"));
            }

            if (session.getSelectedOffer() != null && !session.getSelectedOffer().equals("{}")) {
                try {
                    Map<String, Object> selectedOffer = objectMapper.readValue(session.getSelectedOffer(), Map.class);
                    if (!selectedOffer.containsKey("interestRate") || !selectedOffer.containsKey("loanAmount") ||
                        !selectedOffer.containsKey("monthlyPayment") || !selectedOffer.containsKey("repaymentPeriod") ||
                        !selectedOffer.containsKey("totalRepayment") || !selectedOffer.containsKey("bankName")) {
                        log.error("selectedOffer missing required fields for userId: {}", userId);
                        return ResponseEntity.badRequest().body(Map.of(
                                "status", "error",
                                "message", "selectedOffer missing required fields"
                        ));
                    }
                    loanApplication.setOfferData(session.getSelectedOffer());
                    loanApplication.setInterestRate(((Number) selectedOffer.get("interestRate")).doubleValue());
                    loanApplication.setLoanAmount(((Number) selectedOffer.get("loanAmount")).doubleValue());
                    loanApplication.setMonthlyPayment(((Number) selectedOffer.get("monthlyPayment")).doubleValue());
                    loanApplication.setRepaymentPeriod((Integer) selectedOffer.get("repaymentPeriod"));
                    loanApplication.setTotalRepayment(((Number) selectedOffer.get("totalRepayment")).doubleValue());
                    loanApplication.setBankName((String) selectedOffer.get("bankName"));
                } catch (Exception e) {
                    log.error("Failed to parse selectedOffer for userId: {}", userId, e);
                    return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                            "status", "error",
                            "message", "Failed to parse selected offer: " + e.getMessage()
                    ));
                }
            } else {
                log.error("No selected offer found for userId: {} during submission", userId);
                return ResponseEntity.badRequest().body(Map.of(
                        "status", "error",
                        "message", "No selected offer found"
                ));
            }

            log.debug("Saving LoanApplication for userId: {} on submission", userId);
            applicationRepository.save(loanApplication);
            log.debug("LoanApplication saved for userId: {}", userId);

            log.info("Application submitted for userId: {}, applicationId: {}", userId, loanApplication.getId());
            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "message", "Application submitted successfully",
                    "applicationId", loanApplication.getId()
            ));
        } catch (IllegalStateException e) {
            log.error("No active session found during submission for userId: unknown", e);
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of(
                    "status", "error",
                    "message", "No active session found: " + e.getMessage()
            ));
        } catch (Exception e) {
            log.error("Error submitting application for userId: unknown", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "status", "error",
                    "message", "Failed to submit application: " + e.getMessage()
            ));
        }
    }

    @GetMapping("/last-submission")
    public ResponseEntity<?> getLastSubmission() {
        try {
            final String userId = getAuthenticatedUserId();
            Optional<LoanApplication> applicationOpt = applicationRepository.findTopByUserIdAndStatusOrderBySubmissionDateDesc(userId, "SUBMITTED");
            if (applicationOpt.isEmpty()) {
                log.warn("No submitted applications found for userId: {}", userId);
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
                        "status", "error",
                        "message", "No submitted applications found"
                ));
            }

            LoanApplication application = applicationOpt.get();
            Map<String, Object> response = new HashMap<>();
            response.put("applicationId", application.getId());
            response.put("userId", userId);
            try {
                response.put("stepData", application.getStepData() != null ? objectMapper.readValue(application.getStepData(), Map.class) : new HashMap<>());
                response.put("applicationData", application.getApplicationData() != null ? objectMapper.readValue(application.getApplicationData(), Map.class) : new HashMap<>());
            } catch (Exception e) {
                log.error("Failed to parse application data for userId: {}", userId, e);
                response.put("stepData", new HashMap<>());
                response.put("applicationData", new HashMap<>());
            }
            response.put("submissionDate", application.getSubmissionDate());
            response.put("interestRate", application.getInterestRate());
            response.put("loanAmount", application.getLoanAmount());
            response.put("monthlyPayment", application.getMonthlyPayment());
            response.put("repaymentPeriod", application.getRepaymentPeriod());
            response.put("totalRepayment", application.getTotalRepayment());
            response.put("bankName", application.getBankName());

            log.info("Last submission retrieved for userId: {}, applicationId: {}", userId, application.getId());
            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "data", response
            ));
        } catch (IllegalStateException e) {
            log.error("Authentication error during last submission retrieval", e);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "status", "error",
                    "message", "User not authenticated"
            ));
        } catch (Exception e) {
            log.error("Error fetching last submission for userId: unknown", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "status", "error",
                    "message", "Failed to fetch last submission: " + e.getMessage()
            ));
        }
    }

    @GetMapping("/all-submissions")
    public ResponseEntity<?> getAllSubmissions() {
        try {
            final String userId = getAuthenticatedUserId();
            
            List<LoanApplication> applications = applicationRepository.findByUserIdAndStatusOrderBySubmissionDateDesc(
                userId, "SUBMITTED");            
            if (applications.isEmpty()) {
                log.info("No loan applications found for userId: {}", userId);
                return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "data", Collections.emptyList(),
                    "message", "No applications found"
                ));
            }

            List<Map<String, Object>> responseData = new ArrayList<>();
            
            for (LoanApplication application : applications) {
                Map<String, Object> appData = new HashMap<>();
                appData.put("applicationId", application.getId());
                appData.put("status", application.getStatus());
                appData.put("submissionDate", application.getSubmissionDate());

                
                // Add loan details
                appData.put("loanAmount", application.getLoanAmount());
                appData.put("interestRate", application.getInterestRate());
                appData.put("monthlyPayment", application.getMonthlyPayment());
                appData.put("repaymentPeriod", application.getRepaymentPeriod());
                appData.put("totalRepayment", application.getTotalRepayment());
                appData.put("bankName", application.getBankName());
                
                // Parse step data safely
                try {
                    if (application.getStepData() != null) {
                        Map<String, Object> stepData = objectMapper.readValue(application.getStepData(), Map.class);
                        appData.put("stepData", stepData);
                        
                        // Only include fields that actually exist in step1
                        Map<String, Object> step1Data = (Map<String, Object>) stepData.get("step1");
                        if (step1Data != null) {
                            appData.put("fullName", step1Data.get("fullName"));
                            appData.put("nationalId", step1Data.get("nationalId"));
                            appData.put("address", step1Data.get("address"));
                            appData.put("dateOfBirth", step1Data.get("dateOfBirth"));
                        }
                    }
                } catch (Exception e) {
                    log.warn("Failed to parse stepData for applicationId: {}", application.getId(), e);
                }
                
                responseData.add(appData);
            }

            log.info("Retrieved {} applications for userId: {}", applications.size(), userId);
            return ResponseEntity.ok(Map.of(
                "status", "success",
                "data", responseData
            ));
            
        } catch (IllegalStateException e) {
            log.error("Authentication error during applications retrieval", e);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                "status", "error",
                "message", "User not authenticated"
            ));
        } catch (Exception e) {
            log.error("Failed to retrieve applications for userId: unknown", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                "status", "error",
                "message", "Failed to retrieve applications: " + e.getMessage()
            ));
        }
    }

    @GetMapping("/documents/{filename:.+}")
    public ResponseEntity<Resource> serveFile(@PathVariable String filename) {
        try {
            // Create path to the file
            Path filePath = Paths.get(uploadDirectory).resolve(filename).normalize();
            Resource resource = new UrlResource(filePath.toUri());
            
            if (resource.exists() && resource.isReadable()) {
                // Determine content type dynamically
                String contentType = determineContentType(filename);
                
                return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + resource.getFilename() + "\"")
                    .contentType(MediaType.parseMediaType(contentType))
                    .body(resource);
            } else {
                log.error("Could not read file: {}", filename);
                return ResponseEntity.notFound().build();
            }
        } catch (IOException e) {
            log.error("Error serving file: {}", filename, e);
            return ResponseEntity.badRequest().build();
        }
    }

    // Helper method to determine content type
    private String determineContentType(String filename) {
        // Get content type based on file extension
        return MediaTypeFactory.getMediaType(filename)
            .map(MediaType::toString)
            .orElse(MediaType.APPLICATION_OCTET_STREAM_VALUE);
    }

    

    @PutMapping("/update/{applicationId}")
    public ResponseEntity<?> updateApplication(
            @PathVariable Long applicationId,
            @RequestBody Map<String, Object> updates
    ) {
        try {
            final String userId = getAuthenticatedUserId();
            Optional<LoanApplication> appOpt = applicationRepository.findById(applicationId);
            if (appOpt.isEmpty()) {
                log.warn("Application not found for userId: {}, applicationId: {}", userId, applicationId);
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
                        "status", "error",
                        "message", "Application not found"
                ));
            }

            LoanApplication application = appOpt.get();
            if (!application.getUserId().equals(userId)) {
                log.error("Unauthorized update attempt for userId: {}, applicationId: {}", userId, applicationId);
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                        "status", "error",
                        "message", "User not authorized to update this application"
                ));
            }

            if (updates.containsKey("applicationData")) {
                application.setApplicationData(objectMapper.writeValueAsString(updates.get("applicationData")));
            }
            if (updates.containsKey("stepData")) {
                application.setStepData(objectMapper.writeValueAsString(updates.get("stepData")));
            }
            if (updates.containsKey("status")) {
                application.setStatus((String) updates.get("status"));
            }

            log.debug("Saving updated LoanApplication for userId: {}, applicationId: {}", userId, applicationId);
            applicationRepository.save(application);

            // Update user_sessions if stepData or status changes
            Optional<UserSession> sessionOpt = userSessionRepository.findTopByUserIdOrderByCreatedAtDesc(userId);
            if (sessionOpt.isPresent()) {
                UserSession session = sessionOpt.get();
                if (updates.containsKey("stepData")) {
                    session.setStepData(objectMapper.writeValueAsString(updates.get("stepData")));
                }
                if (updates.containsKey("status")) {
                    session.setApplicationStatus((String) updates.get("status"));
                }
                session.setUpdatedAt(LocalDateTime.now());
                log.debug("Updating UserSession for userId: {}, sessionId: {}", userId, session.getId());
                userSessionRepository.save(session);
            }

            log.info("Application updated for userId: {}, applicationId: {}", userId, applicationId);
            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "message", "Application updated successfully"
            ));
        } catch (IllegalStateException e) {
            log.error("Authentication error during application update for applicationId: {}", applicationId, e);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "status", "error",
                    "message", "User not authenticated"
            ));
        } catch (Exception e) {
            log.error("Failed to update applicationId: {} for userId: unknown", applicationId, e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "status", "error",
                    "message", "Update failed: " + e.getMessage()
            ));
        }
    }

    @GetMapping("/drafts")
    public ResponseEntity<?> getDrafts() {
        try {
            final String userId = getAuthenticatedUserId();
            List<UserSession> sessions = userSessionRepository.findAllByUserId(userId);
            List<Map<String, Object>> drafts = sessions.stream()
                    .filter(session -> "DRAFT".equals(session.getApplicationStatus()))
                    .map(session -> {
                        Map<String, Object> draft = new HashMap<>();
                        draft.put("draftId", session.getId());
                        Map<String, Object> stepData = new HashMap<>();
                        try {
                            if (session.getStepData() != null) {
                                stepData = objectMapper.readValue(session.getStepData(), Map.class);
                            }
                            draft.put("stepData", stepData);
                        } catch (Exception e) {
                            log.error("Failed to parse stepData for draftId: {}", session.getId(), e);
                            draft.put("stepData", stepData);
                        }
                        draft.put("currentStep", session.getCurrentStep());
                        draft.put("createdAt", session.getCreatedAt().toString());

                        // Extract documents
                        List<Map<String, String>> documents = new ArrayList<>();
                        String[] documentTypes = {"idCardMetadata", "payslipMetadata", "bankStatementMetadata"};
                        for (String docType : documentTypes) {
                            int stepNumber = docType.equals("idCardMetadata") ? 1 : docType.equals("payslipMetadata") ? 2 : 3;
                            Map<String, Object> step = (Map<String, Object>) stepData.get("step" + stepNumber);
                            if (step != null && step.containsKey(docType)) {
                                Map<String, Object> metadata = (Map<String, Object>) step.get(docType);
                                if (metadata != null && metadata.containsKey("fileName") && metadata.containsKey("fileUrl")) {
                                    documents.add(Map.of(
                                            "type", docType.replace("Metadata", ""),
                                            "fileName", metadata.get("fileName").toString(),
                                            "fileUrl", metadata.get("fileUrl").toString(),
                                            "originalName", metadata.get("originalName") != null ? metadata.get("originalName").toString() : metadata.get("fileName").toString(),
                                            "uploadedAt", metadata.getOrDefault("uploadDate", "").toString()
                                    ));
                                }
                            }
                        }
                        draft.put("documents", documents);

                        return draft;
                    })
                    .collect(Collectors.toList());

            log.info("Drafts retrieved for userId: {}, count: {}", userId, drafts.size());
            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "drafts", drafts
            ));
        } catch (IllegalStateException e) {
            log.error("Authentication error during drafts retrieval", e);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "status", "error",
                    "message", "User not authenticated"
            ));
        } catch (Exception e) {
            log.error("Error fetching drafts for userId: unknown", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "status", "error",
                    "message", "Failed to fetch drafts: " + e.getMessage()
            ));
        }
    }

    @GetMapping("/restore-draft/{draftId}")
    public ResponseEntity<?> restoreDraft(@PathVariable String draftId) {
        try {
            final String userId = getAuthenticatedUserId();
            Optional<UserSession> sessionOpt = userSessionRepository.findById(draftId);
            if (sessionOpt.isEmpty()) {
                log.warn("Draft not found for draftId: {}", draftId);
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
                        "status", "error",
                        "message", "Draft not found"
                ));
            }

            UserSession session = sessionOpt.get();
            if (session.getUserId() == null) {
                log.error("Invalid draft: draftId {} has null userId", draftId);
                return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of(
                        "status", "error",
                        "message", "Invalid draft: user ID is missing"
                ));
            }

            if (!session.getUserId().equals(userId)) {
                log.error("Unauthorized access attempt for draftId: {} by userId: {}", draftId, userId);
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                        "status", "error",
                        "message", "Draft does not belong to user"
                ));
            }

            Map<String, Object> response = new HashMap<>();
            response.put("draftId", session.getId());
            response.put("userId", session.getUserId());
            try {
                response.put("stepData", session.getStepData() != null ? objectMapper.readValue(session.getStepData(), Map.class) : new HashMap<>());
                response.put("selectedOffer", session.getSelectedOffer() != null ? objectMapper.readValue(session.getSelectedOffer(), Map.class) : new HashMap<>());
                response.put("loanSimulation", session.getLoanSimulation() != null ? objectMapper.readValue(session.getLoanSimulation(), Map.class) : new HashMap<>());
            } catch (Exception e) {
                log.error("Failed to parse draft data for draftId: {}", draftId, e);
                response.put("stepData", new HashMap<>());
                response.put("selectedOffer", new HashMap<>());
                response.put("loanSimulation", new HashMap<>());
            }
            response.put("currentStep", session.getCurrentStep() != null ? session.getCurrentStep() : 1);

            log.info("Draft restored successfully for draftId: {} and userId: {}", draftId, userId);
            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "data", response
            ));
        } catch (IllegalStateException e) {
            log.error("Authentication error for draftId: {}", draftId, e);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "status", "error",
                    "message", "User not authenticated"
            ));
        } catch (Exception e) {
            log.error("Error restoring draft: {}", draftId, e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "status", "error",
                    "message", "Failed to restore draft: " + e.getMessage()
            ));
        }
    }

    @DeleteMapping("/delete-draft/{draftId}")
    public ResponseEntity<?> deleteDraft(@PathVariable String draftId) {
        try {
            final String userId = getAuthenticatedUserId();
            Optional<UserSession> sessionOpt = userSessionRepository.findById(draftId);
            if (sessionOpt.isEmpty()) {
                log.warn("Draft not found for draftId: {}", draftId);
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
                        "status", "error",
                        "message", "Draft not found"
                ));
            }

            UserSession session = sessionOpt.get();
            if (session.getUserId() == null) {
                log.error("Invalid draft: draftId {} has null userId", draftId);
                return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of(
                        "status", "error",
                        "message", "Invalid draft: user ID is missing"
                ));
            }

            if (!session.getUserId().equals(userId)) {
                log.error("Unauthorized access attempt for draftId: {} by userId: {}", draftId, userId);
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                        "status", "error",
                        "message", "Draft does not belong to user"
                ));
            }

            userSessionRepository.deleteById(draftId);
            Optional<LoanApplication> appOpt = applicationRepository.findTopByUserIdAndStatusOrderByIdDesc(userId, "DRAFT");
            appOpt.ifPresent(application -> applicationRepository.delete(application));
            log.info("Deleted draft: {} and associated loan application for userId: {}", draftId, userId);

            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "message", "Draft deleted successfully"
            ));
        } catch (IllegalStateException e) {
            log.error("Authentication error during draft deletion for draftId: {}", draftId, e);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "status", "error",
                    "message", "User not authenticated"
            ));
        } catch (Exception e) {
            log.error("Error deleting draft: {} for userId: unknown", draftId, e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "status", "error",
                    "message", "Failed to delete draft: " + e.getMessage()
            ));
        }
    }
}