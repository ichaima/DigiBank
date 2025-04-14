package com.example.digibank.controllers;

import com.example.digibank.models.LoanApplication;
import com.example.digibank.repositories.LoanApplicationRepository;
import com.example.digibank.models.UserSession;
import com.example.digibank.repositories.UserSessionRepository;
import com.example.digibank.services.FileStorageService;
import com.example.digibank.services.PdfService;
import com.fasterxml.jackson.databind.JsonMappingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import jakarta.ws.rs.core.HttpHeaders;
import org.springframework.http.MediaType;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;

import org.slf4j.Logger;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.util.StringUtils;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.apache.commons.text.StringEscapeUtils;


import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;


@RestController
@RequestMapping("/api/loan-applications")
public class LoanApplicationController {

    private final UserSessionRepository userSessionRepository;
    private final LoanApplicationRepository applicationRepository;
    private final ObjectMapper objectMapper;
    private final FileStorageService fileStorageService;
    private final PdfService pdfService;
    private static final Logger log = LoggerFactory.getLogger(LoanApplicationController.class);
    public static final MediaType APPLICATION_PDF = MediaType.parseMediaType("application/pdf");
;


    // ✅ Single constructor with all dependencies injected
    public LoanApplicationController(
        UserSessionRepository userSessionRepository,
        LoanApplicationRepository applicationRepository,
        ObjectMapper objectMapper,
        FileStorageService fileStorageService,
        PdfService pdfService  // ✅ Inject here

    ) {
        this.userSessionRepository = userSessionRepository;
        this.applicationRepository = applicationRepository;
        this.objectMapper = objectMapper;
        this.fileStorageService = fileStorageService;
        this.pdfService = pdfService;  // ✅ Assign it

    }

    @PostMapping("/save-session")
    public ResponseEntity<Map<String, Object>> saveLoanSession(@RequestBody Map<String, Object> sessionData) {
        try {
            if (sessionData.get("userId") == null || sessionData.get("selectedOffer") == null) {
                return ResponseEntity.badRequest().body(Map.of(
                    "status", "error",
                    "message", "Missing required fields: userId or selectedOffer"
                ));
            }

            String userId = (String) sessionData.get("userId");
            String selectedOffer = objectMapper.writeValueAsString(sessionData.get("selectedOffer"));
            UserSession session = userSessionRepository.findOneByUserId(userId)
                    .orElse(new UserSession(userId, null, null, "IN_PROGRESS"));

            session.setSelectedOffer(selectedOffer);
            session.setApplicationStatus("IN_PROGRESS");

            UserSession savedSession = userSessionRepository.save(session);

            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "status", "success",
                "message", "Loan session saved successfully",
                "sessionId", savedSession.getId(),
                "shouldContinueLoan", true,
                "isLoanApplication", true
            ));
        } catch (JsonProcessingException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of(
                "status", "error",
                "message", "Invalid offer format: " + e.getMessage()
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                "status", "error",
                "message", "Error saving loan session: " + e.getMessage()
            ));
        }
    }

    @GetMapping("/session/{userId}")
    public ResponseEntity<Map<String, Object>> getUserSession(@PathVariable String userId) {
        try {
            Optional<UserSession> sessionOpt = userSessionRepository.findOneByUserId(userId);
            if (sessionOpt.isEmpty()) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
                    "status", "not_found",
                    "message", "User session not found"
                ));
            }

            UserSession session = sessionOpt.get();
            Map<String, Object> response = new HashMap<>();
            response.put("status", "success");
            response.put("data", session);

            boolean hasActiveLoan = session.getSelectedOffer() != null
                    && !session.getSelectedOffer().isEmpty()
                    && !session.getSelectedOffer().equals("null");

            if (hasActiveLoan) {
                response.put("isLoanApplication", true);
                response.put("shouldContinueLoan", true);
            }

            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                "status", "error",
                "message", "Error fetching loan session: " + e.getMessage()
            ));
        }
    }

    @PatchMapping("/step/{userId}/{stepNumber}")
    public ResponseEntity<?> saveStepData(
        @PathVariable String userId,
        @PathVariable int stepNumber,
        @RequestBody Map<String, Object> stepData
    ) {
        try {
            UserSession session = userSessionRepository.findOneByUserId(userId)
                .orElseThrow(() -> new RuntimeException("User session not found"));

            Map<String, Object> existingData = new HashMap<>();

            if (session.getStepData() != null) {
                existingData = objectMapper.readValue(
                    session.getStepData(),
                    new TypeReference<Map<String, Object>>() {}
                );
            }

            existingData.put("step" + stepNumber, stepData);

            session.setStepData(objectMapper.writeValueAsString(existingData));
            userSessionRepository.save(session);

            return ResponseEntity.ok(Map.of("status", "success"));

        } catch (JsonProcessingException e) {
            return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", "Failed to process JSON", "details", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", "Unexpected error", "details", e.getMessage()));
        }
    }

    @PostMapping("/upload-id/{userId}")
    public ResponseEntity<?> uploadIdCard(
        @PathVariable String userId,
        @RequestParam("file") MultipartFile file
    ) {
        // 1. Validation: Empty file
        if (file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of(
                "status", "error",
                "message", "ID card file cannot be empty"
            ));
        }
    
        // 2. File size check (5MB)
        if (file.getSize() > 5_242_880) {
            return ResponseEntity.badRequest().body(Map.of(
                "status", "error",
                "message", "ID card file exceeds 5MB limit"
            ));
        }
    
        try {
            // 3. Store file securely
            String fileUrl = fileStorageService.store(file);
            log.info("Stored ID card for user {} at: {}", userId, fileUrl);
    
            // 4. Fetch or create session
            UserSession session = userSessionRepository.findOneByUserId(userId)
                .orElseGet(() -> {
                    UserSession newSession = new UserSession();
                    newSession.setUserId(userId);
                    return newSession;
                });
    
            // 5. Deserialize stepData
            Map<String, Object> stepData = Optional.ofNullable(session.getStepData())
                .map(data -> {
                    try {
                        return objectMapper.readValue(data, new TypeReference<Map<String, Object>>() {});
                    } catch (JsonProcessingException e) {
                        log.error("Error parsing step data", e);
                        return new HashMap<String, Object>();
                    }
                })
                .orElseGet(HashMap::new);
    
            // 6. Store document with structured metadata
            stepData.put("idCardFile", Map.of(
                "url", fileUrl,
                "uploadedAt", LocalDateTime.now().toString(),
                "originalName", file.getOriginalFilename()
            ));
    
            // 7. Save updated session
            session.setStepData(objectMapper.writeValueAsString(stepData));
            userSessionRepository.save(session);
    
            // 8. Response
            return ResponseEntity.ok(Map.of(
                "status", "success",
                "fileUrl", fileUrl
            ));
    
        } catch (Exception e) {
            log.error("ID card upload failed for user {}", userId, e);
            return ResponseEntity.internalServerError().body(Map.of(
                "status", "error",
                "message", "ID card upload failed",
                "details", e.getMessage()
            ));
        }
    }
    

    @GetMapping("/drafts/{userId}")
    public ResponseEntity<List<Map<String, Object>>> getDrafts(@PathVariable String userId) {
        List<UserSession> drafts = userSessionRepository.findByUserIdAndApplicationStatus(userId, "DRAFT");

        List<Map<String, Object>> response = drafts.stream()
            .map(session -> {
                Map<String, Object> draft = new HashMap<>();
                draft.put("id", session.getId());
                draft.put("step", session.getCurrentStep());
                draft.put("createdAt", session.getCreatedAt());
                return draft;
            })
            .collect(Collectors.toList());

        return ResponseEntity.ok(response);
    }

    @GetMapping("/restore-draft/{draftId}")
    public ResponseEntity<?> restoreDraft(@PathVariable String draftId) {
        UserSession session = userSessionRepository.findById(draftId)
            .orElseThrow(() -> new RuntimeException("Draft not found"));
        return ResponseEntity.ok(session.getStepData());
    }

    @PostMapping("/upload-doc/{userId}")
    public ResponseEntity<?> uploadDocument(
        @PathVariable String userId,
        @RequestParam("file") MultipartFile file,
        @RequestParam("type") String docType
    ) {
        // 1. Input Validation
        if (file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of(
                "status", "error",
                "message", "File cannot be empty"
            ));
        }

        // 2. File Size Check (5MB limit)
        if (file.getSize() > 5_242_880) {
            return ResponseEntity.badRequest().body(Map.of(
                "status", "error",
                "message", "File size exceeds 5MB limit"
            ));
        }

        try {
            // 3. Secure File Storage
            String fileUrl = fileStorageService.store(file);
            log.info("Stored {} for user {} at: {}", docType, userId, fileUrl);

            // 4. Session Handling
            UserSession session = userSessionRepository.findOneByUserId(userId)
                .orElseGet(() -> {
                    UserSession newSession = new UserSession();
                    newSession.setUserId(userId);
                    return newSession;
                });

            // 5. Data Merging
            Map<String, Object> stepData = Optional.ofNullable(session.getStepData())
                .map(data -> {
                    try {
                        return objectMapper.readValue(data, new TypeReference<Map<String, Object>>() {});
                    } catch (JsonProcessingException e) {
                        log.error("Error parsing step data", e);
                        return new HashMap<String, Object>();
                    }
                })
                .orElseGet(HashMap::new);

            // 6. Type-Safe Storage
            stepData.put(docType + "File", Map.of(
                "url", fileUrl,
                "uploadedAt", LocalDateTime.now().toString(),
                "originalName", file.getOriginalFilename()
            ));

            // 7. Atomic Save
            session.setStepData(objectMapper.writeValueAsString(stepData));
            UserSession savedSession = userSessionRepository.save(session);

            return ResponseEntity.ok(Map.of(
                "status", "success",
                "fileUrl", fileUrl,
                "sessionId", savedSession.getId()
            ));

        } catch (Exception e) {
            log.error("Document upload failed for user {}", userId, e);
            return ResponseEntity.internalServerError().body(Map.of(
                "status", "error",
                "message", "Failed to process document",
                "technicalDetails", e.getMessage()
            ));
        }
    }

    @PostMapping("/upload-bank-statement/{userId}")
    public ResponseEntity<?> uploadBankStatement(
        @PathVariable String userId,
        @RequestParam("file") MultipartFile file
    ) {
        try {
            // 1. Store file
            String fileUrl = fileStorageService.store(file);
            log.info("Stored bank statement for user {} at: {}", userId, fileUrl);
    
            // 2. Update session
            UserSession session = userSessionRepository.findOneByUserId(userId)
                .orElseGet(() -> new UserSession());
    
            Map<String, Object> stepData = Optional.ofNullable(session.getStepData())
                .map(data -> {
                    try {
                        return objectMapper.readValue(data, new TypeReference<Map<String, Object>>() {});
                    } catch (JsonProcessingException e) {
                        log.error("Error parsing step data", e);
                        return new HashMap<String, Object>();
                    }
                })
                .orElseGet(HashMap::new);
    
            // 3. Structured storage
            stepData.put("bankStatementFile", Map.of(
                "url", fileUrl,
                "uploadedAt", LocalDateTime.now().toString(),
                "originalName", file.getOriginalFilename()
            ));
    
            session.setStepData(objectMapper.writeValueAsString(stepData));
            userSessionRepository.save(session);
    
            return ResponseEntity.ok(Map.of(
                "status", "success",
                "fileUrl", fileUrl,
                "documentType", "bank-statement"
            ));
    
        } catch (Exception e) {
            log.error("Bank statement upload failed", e);
            return ResponseEntity.internalServerError().body(Map.of(
                "status", "error",
                "message", "Bank statement upload failed",
                "details", e.getMessage()
            ));
        }
    }

    @PostMapping("/submit/{userId}")
    public ResponseEntity<?> submitApplication(
        @PathVariable String userId,
        @AuthenticationPrincipal Jwt principal) {
        
        try {
            // 1. Get user session with proper error handling
            UserSession session = userSessionRepository.findOneByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(
                    HttpStatus.NOT_FOUND, 
                    "No active application found for user: " + userId
                ));

            // 2. Enhanced completeness check
            if (!isApplicationComplete(session)) {
                Map<String, String> missing = getMissingSections(session.getStepData());
                return ResponseEntity.badRequest().body(Map.of(
                    "status", "error",
                    "message", "Incomplete application",
                    "missingSections", missing
                ));
            }

            // 3. Create and save application
            LoanApplication application = new LoanApplication();
            application.setUserId(userId);
            application.setApplicationData(session.getStepData());
            application.setStatus("SUBMITTED");
            application.setSubmissionDate(LocalDateTime.now());
            
            LoanApplication savedApp = applicationRepository.save(application);
            
            // 4. Return proper response structure
            return ResponseEntity.ok(Map.of(
                "status", "success",
                "data", Map.of(
                    "id", savedApp.getId(),
                    "message", "Application submitted successfully"
                )
            ));

        } catch (ResponseStatusException e) {
            throw e; // Re-throw explicit status exceptions
        } catch (Exception e) {
            log.error("Submission failed for user {}", userId, e);
            throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Submission failed: " + e.getMessage(),
                e
            );
        }
    }

    private Map<String, String> getMissingSections(String stepData) {
        try {
            Map<String, Object> data = objectMapper.readValue(stepData, new TypeReference<>() {});
            Map<String, String> missing = new HashMap<>();
            
            if (!data.containsKey("step1")) missing.put("personalInfo", "Missing");
            if (!data.containsKey("step2")) missing.put("employmentInfo", "Missing");
            if (!data.containsKey("step3")) missing.put("financialInfo", "Missing");
            
            return missing;
        } catch (Exception e) {
            return Map.of("applicationData", "Invalid format");
        }
    }

    private boolean isApplicationComplete(UserSession session) {
        try {
            Map<String, Object> data = objectMapper.readValue(
                session.getStepData(), 
                new TypeReference<Map<String, Object>>() {}
            );
            
            return data.containsKey("step1") && 
                data.containsKey("step2") && 
                data.containsKey("step3");
        } catch (Exception e) {
            return false;
        }
    }

    @PostMapping("/save-context")
    public ResponseEntity<Map<String, Object>> saveLoanContext(
        @RequestBody Map<String, Object> contextData) {
        
        try {
            String userId = (String) contextData.get("userId");
            Object loanSimulation = contextData.get("loanSimulation");
            Object selectedOffer = contextData.get("selectedOffer");
    
            // Validate
            if (userId == null || loanSimulation == null || selectedOffer == null) {
                return ResponseEntity.badRequest().body(Map.of(
                    "status", "error",
                    "message", "Missing required fields"
                ));
            }
    
            // Find or create session
            UserSession session = userSessionRepository.findOneByUserId(userId)
                .orElse(new UserSession(userId, null, null, "IN_PROGRESS"));
    
            // Store as raw JSON strings
            session.setLoanSimulation(objectMapper.writeValueAsString(loanSimulation));
            session.setSelectedOffer(objectMapper.writeValueAsString(selectedOffer));
            
            userSessionRepository.save(session);
            
            return ResponseEntity.ok(Map.of(
                "status", "success",
                "message", "Context saved successfully"
            ));
            
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of(
                "status", "error",
                "message", "Failed to save context: " + e.getMessage()
            ));
        }
    }
    
    @GetMapping("/context/{userId}")
    public ResponseEntity<Map<String, Object>> getLoanContext(@PathVariable String userId) {
        try {
            Optional<UserSession> sessionOpt = userSessionRepository.findOneByUserId(userId);
            if (sessionOpt.isEmpty()) {
                return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "data", Map.of()
                ));
            }

            UserSession session = sessionOpt.get();
            Map<String, Object> responseData = new HashMap<>();

            // Deserialize loan simulation ensuring no double encoding
            if (StringUtils.hasText(session.getLoanSimulation())) {
                try {
                    String loanSimStr = unwrapJsonString(session.getLoanSimulation());
                    Object loanSimulation = objectMapper.readValue(loanSimStr, Object.class);
                    responseData.put("loanSimulation", loanSimulation);
                } catch (Exception e) {
                    log.error("Error parsing loan simulation", e);
                    responseData.put("loanSimulation", Map.of());
                }
            }

            // Deserialize selected offer ensuring no double encoding
            if (StringUtils.hasText(session.getSelectedOffer())) {
                try {
                    String selectedOfferStr = unwrapJsonString(session.getSelectedOffer());
                    Object selectedOffer = objectMapper.readValue(selectedOfferStr, Object.class);
                    responseData.put("selectedOffer", selectedOffer); // parsed object, not a string
                } catch (Exception e) {
                    log.error("Error parsing selected offer", e);
                    responseData.put("selectedOffer", Map.of());
                }
            }

            return ResponseEntity.ok(Map.of(
                "status", "success",
                "data", responseData
            ));
        } catch (Exception e) {
            log.error("Error loading loan context", e);
            return ResponseEntity.ok(Map.of(
                "status", "success",
                "data", Map.of(),
                "message", "Context loaded with partial data"
            ));
        }
    }

    /**
     * Helper method to unwrap a JSON string in case it is double encoded.
     * If the string starts and ends with quotes, it removes those and unescapes the inner content.
     */
    private String unwrapJsonString(String jsonStr) {
        jsonStr = jsonStr.trim();
        if (jsonStr.startsWith("\"") && jsonStr.endsWith("\"")) {
            // Remove the extra leading and trailing quotes.
            jsonStr = jsonStr.substring(1, jsonStr.length() - 1);
            // Unescape any escaped characters inside the string.
            jsonStr = StringEscapeUtils.unescapeJson(jsonStr);
        }
        return jsonStr;
    }
    

    @GetMapping("/documents/{userId}")
    public ResponseEntity<Map<String, Object>> getUploadedDocuments(
        @PathVariable String userId) {
        
        try {
            UserSession session = userSessionRepository.findOneByUserId(userId)
                .orElseThrow(() -> new RuntimeException("Session not found"));
                
            Map<String, Object> stepData = objectMapper.readValue(
                session.getStepData(),
                new TypeReference<Map<String, Object>>() {}
            );
            
            // Extract document references
            Map<String, Object> documents = new HashMap<>();
            if (stepData.containsKey("idCardImage")) {
                documents.put("idCard", stepData.get("idCardImage"));
            }
            if (stepData.containsKey("payslipFile")) {
                documents.put("payslip", stepData.get("payslipFile"));
            }
            if (stepData.containsKey("bankStatementFile")) {
                documents.put("bankStatement", stepData.get("bankStatementFile"));
            }
            
            return ResponseEntity.ok(Map.of(
                "status", "success",
                "documents", documents
            ));
            
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of(
                "status", "error",
                "message", "Failed to load documents"
            ));
        }
    }


    @GetMapping("/last-submission/{userId}")
    public ResponseEntity<?> getLastSubmission(@PathVariable String userId) {
        try {
            UserSession session = userSessionRepository
            .findTopByUserIdOrderByCreatedAtDesc(userId)
            .orElseThrow(() -> new RuntimeException("No submissions found"));
        
                
            return ResponseEntity.ok(Map.of(
                "status", "success",
                "data", session
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
                "status", "error",
                "message", e.getMessage()
            ));
        }
    }

    @GetMapping("/generate-pdf/{applicationId}")
    public ResponseEntity<Resource> generatePdf(@PathVariable Long applicationId) {
        try {
            // 1. Get application data
            LoanApplication application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new RuntimeException("Application not found"));
            
            // 2. Generate PDF (implementation depends on your PDF library)
            byte[] pdfBytes = pdfService.generateLoanApplicationPdf(application);
            
            // 3. Create response
            ByteArrayResource resource = new ByteArrayResource(pdfBytes);
            
            return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, 
                    "attachment; filename=application_"+applicationId+".pdf")
                .contentType(MediaType.APPLICATION_PDF)
                .contentLength(pdfBytes.length)
                .body(resource);
                
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @PatchMapping("/{applicationId}")
    public ResponseEntity<?> updateApplication(
        @PathVariable Long applicationId,
        @RequestBody Map<String, Object> updates,
        @AuthenticationPrincipal Jwt principal) {
        
        try {
            LoanApplication application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new RuntimeException("Application not found"));
                
            // Apply updates
            if (updates.containsKey("applicationData")) {
                application.setApplicationData(objectMapper.writeValueAsString(updates.get("applicationData")));
            }
            
            LoanApplication updated = applicationRepository.save(application);
            
            return ResponseEntity.ok(Map.of(
                "status", "success",
                "message", "Application updated"
            ));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of(
                "status", "error",
                "message", "Update failed: " + e.getMessage()
            ));
        }
    }
}