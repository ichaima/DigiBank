import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router'; 
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule], 
  templateUrl: './signup.component.html',
  styleUrls: ['./signup.component.css']
})
export class SignupComponent {
  firstName: string = '';
  lastName: string = '';
  birthday = { month: '', day: '', year: '' };
  gender: string = 'female';  // Default gender to avoid errors
  email: string = '';
  password: string = ''; 
  confirmPassword: string = ''; 

  months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  days = Array.from({ length: 31 }, (_, i) => (i + 1).toString());
  years = Array.from({ length: 100 }, (_, i) => (new Date().getFullYear() - i).toString());

  constructor(private authService: AuthService, private router: Router) {}

  validatePassword(password: string): boolean {
    const regex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,}$/; // At least 8 characters, 1 letter, 1 number
    return regex.test(password);
  }

  signup() {
    if (this.password !== this.confirmPassword) {
      alert('Passwords do not match!');
      return;
    }

    if (!this.validatePassword(this.password)) {
      alert('Password must be at least 8 characters long and contain at least one letter and one number.');
      return;
    }

    if (!this.birthday.month || !this.birthday.day || !this.birthday.year) {
      alert('Please select a valid birth date.');
      return;
    }

    const monthIndex = this.months.indexOf(this.birthday.month) + 1;
    const formattedBirthDate = `${this.birthday.year}-${monthIndex.toString().padStart(2, '0')}-${this.birthday.day.padStart(2, '0')}`;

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
        alert('Registration successful! Please login.');
        this.router.navigate(['/login']);
      },
      error: (error) => {
        console.error('Signup failed:', error);
        alert('Signup failed. Please try again.');
      }
    });
  }
}
