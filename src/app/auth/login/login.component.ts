import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {
  email: string = '';
  password: string = '';
  isLoading: boolean = false;


  constructor(private authService: AuthService, private router: Router) {}

  login() {
    this.isLoading = true; // Show loading spinner
    setTimeout(() => {
      this.authService.login('fake-jwt-token');
      this.router.navigate(['/apply']);
      this.isLoading = false; // Hide loading spinner
    }, 2000); // Simulate a 2-second delay
  }
}