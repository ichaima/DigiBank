package com.example.digibank;

import com.example.digibank.config.TestSecurityConfig;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@Import(TestSecurityConfig.class)
@ActiveProfiles("test")
class DigibankApplicationTests {

    @Test
    void contextLoads() {
        // This test will pass if the application context loads successfully
    }
}