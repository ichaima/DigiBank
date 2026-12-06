import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
import { AuthService } from '../../services/auth.service';
import { CommonModule } from '@angular/common'; 
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { gsap } from 'gsap';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterModule, MatSnackBarModule],
  templateUrl: './forgot-password.component.html',
  styleUrls: ['./forgot-password.component.css']
})
export class ForgotPasswordComponent {
  email: string = '';
  isLoading: boolean = false;
  isSuccess: boolean = false;
  errorMessage: string = '';

  constructor(
    private authService: AuthService,
    private router: Router,
    private snackBar: MatSnackBar
  ) {}

  onSubmit() {
    // Basic validation
    if (!this.email) {
      this.errorMessage = 'Please enter your email';
      return;
    }
    
    // Simple email format validation
    if (!this.email.includes('@')) {
      this.errorMessage = 'Please enter a valid email address';
      return;
    }
    
    this.isLoading = true;
    this.errorMessage = '';
    
    this.authService.forgotPassword(this.email).subscribe({
      next: (response) => {
        this.isLoading = false;
        this.isSuccess = true;
        
        // Show success message
        this.snackBar.open(
          'If this email exists in our system, you will receive a password reset link shortly.', 
          'Close', 
          { duration: 5000 }
        );
      },
      error: (error) => {
        this.isLoading = false;
        
        // Show error message (generic for security)
        this.errorMessage = 'There was an error processing your request. Please try again.';
        console.error('Forgot password error:', error);
        
        this.snackBar.open(
          'There was an error processing your request. Please try again.',
          'Close',
          { duration: 5000, panelClass: ['error-snackbar'] }
        );
      }
    });
  }
}