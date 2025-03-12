import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router'; // Add this import
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule], // Add CommonModule and FormsModule
  templateUrl: './signup.component.html',
  styleUrls: ['./signup.component.css']
})
export class SignupComponent {
  firstName: string = '';
  lastName: string = '';
  birthday = { month: '', day: '', year: '' };
  gender: string = '';
  email: string = '';
  password: string = ''; // Assurez-vous que ces propriétés existent bien
  confirmPassword: string = ''; 

  months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  days = Array.from({ length: 31 }, (_, i) => (i + 1).toString());
  years = Array.from({ length: 100 }, (_, i) => (new Date().getFullYear() - i).toString());

  constructor(private authService: AuthService, private router: Router) {}

  signup() {
    if (this.password !== this.confirmPassword) {
      alert('Passwords do not match!');
      return;
    }

    // Simulate signup success
    this.authService.login('fake-jwt-token');
    this.router.navigate(['/apply']); // Redirect to loan application
  }
}
