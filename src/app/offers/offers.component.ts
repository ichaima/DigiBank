import { Component, OnInit, AfterViewInit } from '@angular/core';
import { Router } from '@angular/router'; 
import { RouterModule } from '@angular/router'; 
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { AuthService } from '../services/auth.service';
import { HeaderComponent } from '../header/header.component';
import { LoanSimulationService } from '../services/loan-simulation.service';
import { LoanApplicationService } from '@app/services/loan-application.service';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { gsap } from 'gsap';

interface LoanOffer {
  id: number;
  bankName: string;
  loanAmount: number;
  interestRate: number;
  repaymentPeriod: number;
  monthlyPayment: number;
  totalRepayment: number;
}

interface LoanDetails {
  loanAmount: number;
  repaymentPeriod: number;
  monthlyIncome: number;
  insurance: boolean;
  purchasePurpose: string ;
  customPurpose: string ;
}

@Component({
  selector: 'app-offers',
  standalone: true,
  imports: [ RouterModule, CommonModule, MatSnackBarModule],
  templateUrl: './offers.component.html',
  styleUrls: ['./offers.component.css'],
})
export class OffersComponent implements OnInit, AfterViewInit {
  offer: LoanOffer | null = null;
  loanDetails: LoanDetails | null = null;
  isLoading: boolean = true;
  error: string | null = null;

  constructor(
    private router: Router,
    private authService: AuthService,
    private http: HttpClient,
    private loanSimulationService: LoanSimulationService,
    private loanAppService: LoanApplicationService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.validateLoanDetails();
  }

  ngAfterViewInit(): void {
    this.initAnimations();
  }

  private initAnimations(): void {
    if (this.offer) {
      gsap.from('.offer', {
        opacity: 0,
        y: 30,
        duration: 0.8,
        ease: 'power2.out'
      });
      
      gsap.from('.offer .flex', {
        opacity: 0,
        y: 20,
        stagger: 0.1,
        duration: 0.6,
        delay: 0.3,
        ease: 'power1.out'
      });
    }
  }

  private validateLoanDetails(): void {
    const loanDetailsStr = localStorage.getItem('loanDetails');

    if (!loanDetailsStr) {
      this.handleError('Missing loan details');
      return;
    }

    try {
      this.loanDetails = JSON.parse(loanDetailsStr);

      if (!this.loanDetails || !this.loanDetails.loanAmount || !this.loanDetails.repaymentPeriod) {
        throw new Error('Invalid loan details');
      }

      this.fetchOffer();
    } catch (err) {
      this.handleError('Invalid loan details format');
    }
  }

  private handleError(message: string): void {
    this.error = message;
    this.snackBar.open(this.error, 'Close', { duration: 3000 });
    this.router.navigate(['/loan-simulation']);
    this.isLoading = false;
  }

  fetchOffer(): void {
    if (!this.loanDetails) return;

    const { loanAmount, repaymentPeriod, monthlyIncome, insurance } = this.loanDetails;

    this.http.get<LoanOffer[]>(
      `http://localhost:9090/api/offers/${loanAmount}/${repaymentPeriod}/${monthlyIncome}/${insurance}`
    ).subscribe({
      next: (data) => {
        if (!data || data.length === 0) {
          this.error = 'No offer available for the given parameters.';
          this.snackBar.open(this.error, 'Close', { duration: 3000 });
        } else {
          this.offer = data[0];
        }
        this.isLoading = false;
      },
      error: (err) => {
        this.handleApiError(err);
      },
    });
  }

  private handleApiError(err: any): void {
    const status = err.status;
    if (status === 400) {
      this.error = 'Invalid simulation: Amount must be ≤ 25,000 and period ≤ 36 months.';
    } else {
      this.error = 'Failed to load offer. Please try again.';
    }
    this.snackBar.open(this.error, 'Close', { duration: 3000 });
    this.isLoading = false;
    console.error('Error fetching loan offer:', err);
  }

  applyForLoan(): void {
    if (!this.offer) {
      this.snackBar.open('No offer selected', 'Close', { duration: 3000 });
      return;
    }

    // Get loan details from localStorage
    const loanDetails = JSON.parse(localStorage.getItem('loanDetails') || '{}');
    
    // Show loading state
    this.isLoading = true;

    if (this.authService.isAuthenticated()) {
      // User is already authenticated - save context directly
      this.loanAppService.saveContext(loanDetails, this.offer).subscribe({
        next: (response) => {
          this.isLoading = false;
          console.log('Context saved successfully:', response);
          // Redirection is handled in saveContext
        },
        error: (err) => {
          this.isLoading = false;
          console.error('Failed to save context:', err);
          this.snackBar.open(
            err.message || 'Failed to save application. Please try again.',
            'Close',
            { duration: 5000 }
          );
          if (err.message.includes('session expired')) {
            this.router.navigate(['/login'], { queryParams: { sessionExpired: true } });
          }
        },
      });
    } else {
      // For non-authenticated users
      this.loanAppService.saveTempContext(loanDetails, this.offer).subscribe({
        next: (response) => {
          this.isLoading = false;
          console.log('Temp context saved successfully:', response);
          
          // Always backup to session storage for reliability
          this.saveLoanContext(loanDetails);
          
          // Always redirect to login
          this.redirectToLogin(loanDetails);
        },
        error: (err) => {
          this.isLoading = false;
          console.error('Failed to save temp context:', err);
          
          // This error should rarely happen now with our fallback mechanism
          this.snackBar.open('Encountered an issue saving your offer, but we\'ll continue with your application.', 'Close', {
            duration: 5000,
          });
          
          // Still save data to session storage and redirect to login
          this.saveLoanContext(loanDetails);
          this.redirectToLogin(loanDetails);
        },
      });
    }
  }

  private saveLoanContext(loanDetails: any): void {
    // Save both keys for maximum compatibility
    sessionStorage.setItem(this.loanAppService.tempContextKey || 'tempContext', JSON.stringify({
      loanSimulation: loanDetails,
      selectedOffer: this.offer,
    }));
    
    // For backward compatibility
    sessionStorage.setItem('loanContext', JSON.stringify({
      loanSimulation: loanDetails,
      selectedOffer: this.offer,
    }));
    sessionStorage.setItem('selectedOffer', JSON.stringify(this.offer));
    
    // Set redirect flag
    sessionStorage.setItem('redirectFromLoanOffer', 'true');
  }

  private redirectToLogin(loanDetails: any): void {
    // Navigate to login with indicator we came from loan offer
    this.router.navigate(['/login'], {
      queryParams: { from: 'loan-offer' }
    });
  }

  private handleSuccessfulApplication(res: any): void {
    this.loanAppService.setDraftId(res.sessionId);
    this.router.navigate(['/loan-application/personal-info']);
  }

  private handleApplicationError(err: any): void {
    console.error('Failed to save context:', err);
    this.snackBar.open('Failed to save offer', 'Close', { duration: 3000 });
  }
}