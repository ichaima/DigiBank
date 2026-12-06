package com.example.digibank.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

import jakarta.ws.rs.HttpMethod;

import java.util.List;

@Configuration
@EnableWebSecurity
@Order(1)
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http.securityMatcher("/api/**") 
            .cors(cors -> cors.configurationSource(request -> {
                CorsConfiguration config = new CorsConfiguration();
                config.setAllowedOrigins(List.of("http://localhost:4200")); 
                config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE","PATCH", "OPTIONS"));
                config.setAllowedHeaders(List.of("*"));
                config.setAllowCredentials(true);
                return config;
            }))
            .csrf(csrf -> csrf.disable())  
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/auth/**", "/api/loan-simulation", "/api/offers/**","/api/loan-applications/save-temp-context","/api/loan-applications/documents/**","/api/reports/submit").permitAll()
                .requestMatchers(HttpMethod.PATCH, "/api/loan-applications/step/**").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/loan-applications/upload-doc/**").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/loan-applications/submit/**").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/loan-applications/last-submission/**").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/loan-applications/upload-id/**").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/loan-applications/drafts/**").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/loan-applications/restore-draft/**").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/loan-applications/documents/**").authenticated()
                .requestMatchers(HttpMethod.GET, "api/loan-application/documents/{filename:.+}").authenticated()
                .requestMatchers("/api/loan-applications/agent/**").authenticated() 
                .requestMatchers("/api/admin/stats/**").authenticated() 




                .anyRequest().authenticated()  
            )
            .oauth2ResourceServer(oauth2 -> oauth2
                .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter()))
            )
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
        
        return http.build();
    }
    

    @Bean
    public JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtGrantedAuthoritiesConverter converter = new JwtGrantedAuthoritiesConverter();
        converter.setAuthorityPrefix("ROLE_");
        converter.setAuthoritiesClaimName("roles");

        JwtAuthenticationConverter jwtConverter = new JwtAuthenticationConverter();
        jwtConverter.setJwtGrantedAuthoritiesConverter(converter);
        return jwtConverter;
    }

    @Bean
    public CorsFilter corsFilter() {
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.of("http://localhost:4200")); // Allow frontend
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "PATCH","OPTIONS")); // Allowed methods
        config.setAllowedHeaders(List.of("*")); // Allow all headers
        config.setExposedHeaders(List.of("Content-Disposition")); // Important for file downloads
        config.setAllowCredentials(true); // Allow credentials (cookies, authorization headers)
        config.setMaxAge(3600L);

        source.registerCorsConfiguration("/api/**", config);
        return new CorsFilter(source);
    }
}
