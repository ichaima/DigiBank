import { Component, OnInit } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [FormsModule, CommonModule, MatSnackBarModule],
  templateUrl: './reset-password.component.html',
  styleUrls: ['./reset-password.component.css']
})
export class ResetPasswordComponent implements OnInit {
  token: string = '';
  newPassword: string = '';
  confirmPassword: string = '';
  isLoading: boolean = false;
  isSuccess: boolean = false;
  errorMessage: string = '';
  showPassword: boolean = false;
  showConfirmPassword: boolean = false;
  passwordStrength: number = 0;
  passwordStrengthText: string = '';
  passwordStrengthClass: string = 'bg-red-500';
  passwordStrengthTextClass: string = 'text-red-500';
  isTokenValid: boolean = false;
  tokenChecked: boolean = false;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      this.token = params['token'] || '';
      
      if (!this.token) {
        this.errorMessage = 'Invalid or missing reset token';
        this.tokenChecked = true;
        return;
      }
  
      // If coming from Keycloak UI (not email)
      if (!params['source']) {
        this.isTokenValid = false;
        this.errorMessage = 'Please use the link from your email';
      } else {
        this.isTokenValid = true;
      }
      
      this.tokenChecked = true;
    });
  }
  

  hasUppercase(): boolean {
    return /[A-Z]/.test(this.newPassword);
  }

  hasNumber(): boolean {
    return /[0-9]/.test(this.newPassword);
  }

  hasSpecialCharacter(): boolean {
    return /[^A-Za-z0-9]/.test(this.newPassword);
  }

  checkPasswordStrength() {
    let score = 0;
    if (!this.newPassword) {
      this.passwordStrength = 0;
      this.passwordStrengthText = '';
      this.passwordStrengthClass = 'bg-red-500';
      this.passwordStrengthTextClass = 'text-red-500';
      return;
    }

    // Length
    if (this.newPassword.length >= 8) score++;
    if (this.newPassword.length > 12) score++;

    // Complexity
    if (this.hasUppercase()) score++;
    if (this.hasNumber()) score++;
    if (this.hasSpecialCharacter()) score++;

    this.passwordStrength = Math.min(score, 4) * 25;

    // Update UI based on strength
    if (score < 2) {
      this.passwordStrengthText = 'Weak';
      this.passwordStrengthClass = 'bg-red-500';
      this.passwordStrengthTextClass = 'text-red-500';
    } else if (score < 3) {
      this.passwordStrengthText = 'Moderate';
      this.passwordStrengthClass = 'bg-yellow-500';
      this.passwordStrengthTextClass = 'text-yellow-500';
    } else {
      this.passwordStrengthText = 'Strong';
      this.passwordStrengthClass = 'bg-green-500';
      this.passwordStrengthTextClass = 'text-green-500';
    }
  }

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }

  toggleConfirmPasswordVisibility() {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  onSubmit() {
    // Basic validation
    if (!this.token) {
      this.errorMessage = 'Invalid reset token. Please request a new password reset link.';
      return;
    }

    if (!this.newPassword || !this.confirmPassword) {
      this.errorMessage = 'Please enter and confirm your new password';
      return;
    }

    if (this.newPassword !== this.confirmPassword) {
      this.errorMessage = 'Passwords do not match';
      return;
    }

    if (this.passwordStrength < 50) {
      this.errorMessage = 'Please choose a stronger password';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    this.authService.resetPassword(this.token, this.newPassword).subscribe({
      next: (response) => {
        this.isLoading = false;
        this.isSuccess = true;
        
        this.snackBar.open('Password reset successfully!', 'Close', {
          duration: 3000,
          panelClass: ['success-snackbar']
        });
    
        // Force hard redirect to clear Keycloak session
        setTimeout(() => {
          window.location.href = 'http://localhost:4200/login?resetSuccess=true';
        }, 1500);
      },
      error: (error) => {
        this.isLoading = false;
        this.errorMessage = error.error?.message || 'Failed to reset password. Please try again.';
        
        this.snackBar.open(this.errorMessage, 'Close', {
          duration: 5000,
          panelClass: ['error-snackbar']
        });
      }
    });
  }
}