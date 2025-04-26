import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
import { AuthService } from '../../services/auth.service';
import { CommonModule } from '@angular/common'; 
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterModule, MatSnackBarModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css'],
})
export class LoginComponent {
  email: string = '';
  password: string = '';
  isLoading: boolean = false;
  errorMessage: string | null = null;

  constructor(
    private authService: AuthService,
    private router: Router,
    private snackBar: MatSnackBar
  ) {}

  login() {
    this.errorMessage = null;
    this.isLoading = true;

    this.authService.login(this.email, this.password).subscribe({
      next: (response: any) => {
        this.isLoading = false;
        const shouldContinueLoan =
          response?.shouldContinueLoan ||
          response?.isLoanApplication ||
          sessionStorage.getItem('selectedOffer');

        if (shouldContinueLoan && !response?.saveError) {
          // Navigate to personal-info without draftId unless explicitly continuing
          this.router.navigate(['/loan-application/personal-info']);
        } else {
          this.router.navigate(['/user-dashboard']);
        }
      },
      error: (error) => {
        this.isLoading = false;
        this.errorMessage = 'Login failed. Please check your credentials.';
        this.snackBar.open(this.errorMessage, 'Close', { duration: 3000 });
        console.error('Login error:', error);
        this.router.navigate(['/user-dashboard']);
      },
    });
  }
}