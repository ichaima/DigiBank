package com.example.digibank.controllers;

import com.example.digibank.DTO.StatsDTO;
import com.example.digibank.services.StatsService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/stats")
public class StatsController {

    @Autowired
    private StatsService statsService;

    @GetMapping
    public ResponseEntity<StatsDTO> getStats() {
        StatsDTO stats = statsService.getApplicationStats();
        return ResponseEntity.ok(stats);
    }
}
