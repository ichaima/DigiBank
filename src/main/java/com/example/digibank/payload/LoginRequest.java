package com.example.digibank.payload;

public class LoginRequest {
    private String username;
    private String password;
    private String loanDetails; // Add this field
    private String selectedOffer; // Add this field

    // Getters and setters
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public String getLoanDetails() { return loanDetails; }
    public void setLoanDetails(String loanDetails) { this.loanDetails = loanDetails; }

    public String getSelectedOffer() { return selectedOffer; }
    public void setSelectedOffer(String selectedOffer) { this.selectedOffer = selectedOffer; }
}
