import { Component, AfterViewInit } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router'; 
import { AuthService } from '../../services/auth.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { gsap } from 'gsap';

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule], 
  templateUrl: './signup.component.html',
  styleUrls: ['./signup.component.css']
})
export class SignupComponent implements AfterViewInit {
  // Form fields
  firstName: string = '';
  lastName: string = '';
  birthday = { month: '', day: '', year: '' };
  gender: string = 'female';
  email: string = '';
  password: string = '';
  confirmPassword: string = '';
  acceptTerms: boolean = false;
  
  // Validation states
  firstNameValid: boolean | null = null;
  lastNameValid: boolean | null = null;
  emailValid: boolean | null = null;
  passwordValid: boolean | null = null;
  confirmPasswordValid: boolean | null = null;
  ageValid: boolean | null = null;
  
  // State
  isLoading: boolean = false;
  errorMessage: string | null = null;

  // Date options
  months = ['January', 'February', 'March', 'April', 'May', 'June', 
           'July', 'August', 'September', 'October', 'November', 'December'];
  days = Array.from({ length: 31 }, (_, i) => (i + 1).toString());
  years = Array.from({ length: 100 }, (_, i) => (new Date().getFullYear() - i).toString());

  constructor(
    private authService: AuthService, 
    private router: Router,
    private snackBar: MatSnackBar
  ) {}

  ngAfterViewInit(): void {
    this.initAnimations();
  }

  private initAnimations(): void {
    gsap.from('.signup-container', {
      opacity: 0,
      duration: 0.5,
      ease: 'power2.out'
    });
    
    gsap.from('.signup-container form', {
      y: 20,
      opacity: 0,
      duration: 0.8,
      delay: 0.3,
      ease: 'back.out(1)'
    });
  }

  // Real-time validation methods
  validateFirstName(): void {
    this.firstNameValid = this.firstName.trim().length > 0;
  }

  validateLastName(): void {
    this.lastNameValid = this.lastName.trim().length > 0;
  }

  validateEmail(): void {
    const regex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    this.emailValid = regex.test(this.email);
  }

  validatePassword(): void {
    const regex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,}$/;
    this.passwordValid = regex.test(this.password);
  }

  validateConfirmPassword(): void {
    this.confirmPasswordValid = this.password === this.confirmPassword && this.confirmPassword.length > 0;
  }

  validateAge(): void {
    if (!this.birthday.day || !this.birthday.month || !this.birthday.year) {
      this.ageValid = false;
      return;
    }
    
    const monthIndex = this.months.indexOf(this.birthday.month);
    const birthDate = new Date(parseInt(this.birthday.year), monthIndex, parseInt(this.birthday.day));
    const today = new Date();
    const age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      this.ageValid = age - 1 >= 18;
    } else {
      this.ageValid = age >= 18;
    }
  }

  // Field styling based on validation
  getFieldClass(valid: boolean | null): string {
    if (valid === null) return '';
    return valid ? 'border-emerald-400 bg-emerald-50' : 'border-red-400 bg-red-50';
  }

  // Main signup method
  signup() {
    // Run all validations
    this.validateFirstName();
    this.validateLastName();
    this.validateEmail();
    this.validatePassword();
    this.validateConfirmPassword();
    this.validateAge();

    // Check if any field is invalid
    if (!this.firstNameValid || !this.lastNameValid || !this.emailValid || 
        !this.passwordValid || !this.confirmPasswordValid || !this.ageValid || 
        !this.acceptTerms) {
      this.errorMessage = 'Please correct the highlighted fields';
      this.snackBar.open(this.errorMessage, 'Close', { duration: 3000 });
      return;
    }

    this.isLoading = true;

    // Format birth date
    const monthIndex = this.months.indexOf(this.birthday.month);
    const formattedBirthDate = `${this.birthday.year}-${(monthIndex + 1).toString().padStart(2, '0')}-${this.birthday.day.padStart(2, '0')}`;

    const signupData = {
      firstName: this.firstName,
      lastName: this.lastName,
      email: this.email,
      password: this.password,
      gender: this.gender,
      birthDate: formattedBirthDate
    };

    this.authService.signup(signupData).subscribe({
      next: () => {
        this.isLoading = false;
        this.snackBar.open('Registration successful! Please login.', 'Close', { duration: 3000 });
        this.router.navigate(['/login']);
      },
      error: (error) => {
        this.isLoading = false;
        this.errorMessage = 'Signup failed. ' + (error.error?.message || 'Please try again.');
        this.snackBar.open(this.errorMessage, 'Close', { duration: 3000 });
        console.error('Signup failed:', error);
      }
    });
  }
}