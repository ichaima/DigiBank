import { Component, OnInit, AfterViewInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
import { AuthService } from '../../services/auth.service';
import { CommonModule } from '@angular/common'; 
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { gsap } from 'gsap';
import { LoanApplicationService } from '../../services/loan-application.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterModule, MatSnackBarModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css'],
})
export class LoginComponent implements OnInit, AfterViewInit {
  email: string = '';
  password: string = '';
  isLoading: boolean = false;
  errorMessage: string | null = null;
  resetSuccess = false;
  returnUrl: string = '/';
  maxLoginAttempts = 3;
  currentAttempt = 0;

  constructor(
    private authService: AuthService,
    private router: Router,
    private snackBar: MatSnackBar,
    private route: ActivatedRoute,
    private loanAppService: LoanApplicationService
  ) {}

  ngOnInit(): void {
    this.checkResetSuccess();
    this.checkReturnUrl();
  }

  private checkResetSuccess(): void {
    this.route.queryParams.subscribe(params => {
      if (params['resetSuccess']) {
        this.resetSuccess = true;               
        this.snackBar.open(
          'Password reset successful! Please log in with your new password',
          'Close',
          {
            duration: 5000,
            panelClass: ['success-snackbar'],
            verticalPosition: 'top'
          }
        );

        // Remove the flag so it doesn't show again on refresh
        this.router.navigate([], {
          queryParams: { resetSuccess: null },
          queryParamsHandling: 'merge'
        });
      }
    });
  }

  private checkReturnUrl(): void {
    // Check for returnUrl in query parameters
    this.route.queryParams.subscribe(params => {
      if (params['returnUrl']) {
        this.returnUrl = params['returnUrl'];
      }
    });

    // Check for loan application state in navigation extras
    const navigation = this.router.getCurrentNavigation();
    const state = navigation?.extras?.state;
    
    if (state && state['isLoanApplication']) {
      this.returnUrl = '/loan-application/personal-info';
    }
  }

  ngAfterViewInit(): void {
    this.initAnimations();
  }

  private initAnimations(): void {
    gsap.from('.login-container', {
      opacity: 0,
      duration: 0.5,
      ease: 'power2.out'
    });
    
    gsap.from('.login-container form', {
      y: 20,
      opacity: 0,
      duration: 0.8,
      delay: 0.3,
      ease: 'back.out(1)'
    });
  }

  login(): void {
    // Reset error message
    this.errorMessage = null;
    
    // Validate inputs
    if (!this.email || !this.password) {
      this.errorMessage = 'Please enter both email and password';
      this.snackBar.open(this.errorMessage, 'Close', { duration: 3000 });
      return;
    }

    if (this.isLoading) {
      return; // Prevent multiple login attempts
    }

    this.isLoading = true;
    this.currentAttempt++;

    // Backup any existing loan context before login attempt
    this.backupLoanContext();
    
    this.authService.login(this.email, this.password).subscribe({
      next: (response: any) => {
        this.isLoading = false;
        this.handleSuccessfulLogin(response);
      },
      error: (error) => {
        this.handleLoginError(error);
      }
    });
  }

  private backupLoanContext(): void {
    try {
      // Create a backup of the loan context data
      const contextData = {
        tempSessionId: sessionStorage.getItem('tempSessionId'),
        loanContext: sessionStorage.getItem('loanContext'),
        tempContext: sessionStorage.getItem('tempContext'),
        selectedOffer: sessionStorage.getItem('selectedOffer'),
        redirectFromLoanOffer: sessionStorage.getItem('redirectFromLoanOffer'),
        loanDetails: localStorage.getItem('loanDetails')
      };
      
      // Store the backup
      localStorage.setItem('loanContextBackup', JSON.stringify(contextData));
      
      console.log('Loan context backed up before login attempt');
    } catch (e) {
      console.error('Failed to backup loan context:', e);
    }
  }

  private restoreLoanContextIfNeeded(): void {
    try {
      const backupData = localStorage.getItem('loanContextBackup');
      if (!backupData) return;
      
      const backup = JSON.parse(backupData);
      
      // Only restore if data is missing from session storage
      if (!sessionStorage.getItem('tempSessionId') && backup.tempSessionId) {
        sessionStorage.setItem('tempSessionId', backup.tempSessionId);
      }
      
      if (!sessionStorage.getItem('loanContext') && backup.loanContext) {
        sessionStorage.setItem('loanContext', backup.loanContext);
      }
      
      if (!sessionStorage.getItem('tempContext') && backup.tempContext) {
        sessionStorage.setItem('tempContext', backup.tempContext);
      }
      
      if (!sessionStorage.getItem('selectedOffer') && backup.selectedOffer) {
        sessionStorage.setItem('selectedOffer', backup.selectedOffer);
      }
      
      if (!sessionStorage.getItem('redirectFromLoanOffer') && backup.redirectFromLoanOffer) {
        sessionStorage.setItem('redirectFromLoanOffer', backup.redirectFromLoanOffer);
      }
      
      console.log('Restored loan context from backup');
    } catch (e) {
      console.error('Failed to restore loan context backup:', e);
    }
  }

  private handleSuccessfulLogin(response: any): void {
    // First check if we need to check for loan context
    const shouldCheckLoanContext = this.shouldHandleLoanContext();
    
    if (shouldCheckLoanContext) {
      console.log('User logged in with loan context present - initiating context transfer');
      
      // Allow a little time for authentication state to fully update
      setTimeout(() => {
        this.transferLoanContext(response);
      }, 300);
    } else {
      console.log('No loan context detected - proceeding with normal login flow');
      
      // Regular login flow without loan context
      const destination = response?.shouldContinueLoan ? 
        '/loan-application/personal-info' : 
        this.returnUrl || '/';
      
      this.router.navigateByUrl(destination, { replaceUrl: true });
    }
  }

  private shouldHandleLoanContext(): boolean {
    // Check for loan context indicators - use multiple possible storage keys
    return !!(
      sessionStorage.getItem('loanContext') || 
      sessionStorage.getItem('tempContext') || 
      sessionStorage.getItem('selectedOffer') ||
      sessionStorage.getItem('redirectFromLoanOffer') === 'true'
    );
  }

  private transferLoanContext(loginResponse: any): void {
    this.loanAppService.transferTempContextToUser().subscribe({
      next: (result) => {
        console.log('Context transferred successfully after login:', result);
        
        // Clear session storage after successful transfer
        sessionStorage.removeItem('redirectFromLoanOffer');
        
        if (result.redirectTo) {
          // Use the redirect from the response
          this.router.navigate([result.redirectTo]);
        } else {
          // Default redirect
          this.router.navigate(['/loan-application/personal-info']);
        }
      },
      error: (err) => {
        console.error('Error transferring context after login:', err);
        
        // Try to restore backup if transfer failed
        this.restoreLoanContextIfNeeded();
        
        this.snackBar.open('Error loading your application. Another attempt will be made automatically.', 'Close', {
          duration: 5000
        });
        
        // Wait a moment and retry once
        setTimeout(() => {
          this.retryContextTransfer();
        }, 1500);
      }
    });
  }

  private retryContextTransfer(): void {
    console.log('Retrying context transfer...');
    
    this.loanAppService.transferTempContextToUser().subscribe({
      next: (result) => {
        console.log('Context transferred successfully on retry:', result);
        
        // Clear session storage after successful transfer
        this.loanAppService.clearTemporaryStorage();
        
        // Also clear the backup
        localStorage.removeItem('loanContextBackup');
        
        if (result.redirectTo) {
          this.router.navigate([result.redirectTo]);
        } else {
          this.router.navigate(['/loan-application/personal-info']);
        }
      },
      error: (err) => {
        console.error('Context transfer failed even after retry:', err);
        
        // Last resort - redirect to home but keep context data
        this.snackBar.open('Unable to retrieve your application. Starting fresh.', 'Close', {
          duration: 5000
        });
        
        // Clear only some storage to prevent stuck state
        sessionStorage.removeItem('redirectFromLoanOffer');
        
        this.router.navigate(['/']);
      }
    });
  }

  private handleLoginError(error: any): void {
    this.isLoading = false;
    console.error('Login error details:', error);
    
    // Try to restore context if it was cleared during failed login
    if (this.shouldHandleLoanContext()) {
      this.restoreLoanContextIfNeeded();
    }
    
    let errorMessage = 'Login failed. Please check your credentials.';
    
    // Extract the most useful error message
    if (error.error?.message) {
      errorMessage = error.error.message;
    } else if (error.message) {
      errorMessage = error.message;
    } else if (error.status === 500) {
      errorMessage = 'Server error. Please try again later or contact support.';
      
      // If we've had multiple 500 errors, suggest a workaround
      if (this.currentAttempt >= this.maxLoginAttempts) {
        errorMessage += ' You may want to try clearing your browser data and starting over.';
      }
    }
    
    this.errorMessage = errorMessage;
    
    this.snackBar.open(errorMessage, 'Close', {
      duration: 5000,
      panelClass: ['error-snackbar']
    });
  }
}