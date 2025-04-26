import { Component , OnInit } from '@angular/core';
import { Router } from '@angular/router'; 
import { RouterModule } from '@angular/router'; 
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { AuthService } from '../services/auth.service';
import { HeaderComponent } from '../header/header.component';
import { FooterComponent } from '../footer/footer.component';
import { LoanSimulationService } from '../services/loan-simulation.service';
import { LoanApplicationService } from '@app/services/loan-application.service';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';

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
}

@Component({
  selector: 'app-offers',
  standalone: true,
  imports: [HeaderComponent, FooterComponent, RouterModule, CommonModule, MatSnackBarModule],
  templateUrl: './offers.component.html',
  styleUrls: ['./offers.component.css'],
})
export class OffersComponent implements OnInit {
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
    const loanDetailsStr = localStorage.getItem('loanDetails');

    if (!loanDetailsStr) {
      this.error = 'Missing loan details';
      this.snackBar.open(this.error, 'Close', { duration: 3000 });
      this.router.navigate(['/loan-simulation']);
      return;
    }

    try {
      this.loanDetails = JSON.parse(loanDetailsStr);

      if (
        !this.loanDetails ||
        !this.loanDetails.loanAmount ||
        !this.loanDetails.repaymentPeriod
      ) {
        throw new Error('Invalid loan details');
      }

      this.fetchOffer();
    } catch (err) {
      this.error = 'Invalid loan details format';
      this.snackBar.open(this.error, 'Close', { duration: 3000 });
      this.router.navigate(['/loan-simulation']);
    }
  }

  fetchOffer(): void {
    if (!this.loanDetails) return;

    const { loanAmount, repaymentPeriod, monthlyIncome, insurance } = this.loanDetails;

    this.http
      .get<LoanOffer[]>(
        `http://localhost:9090/api/offers/${loanAmount}/${repaymentPeriod}/${monthlyIncome}/${insurance}`
      )
      .subscribe({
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
          const status = err.status;
          if (status === 400) {
            this.error = 'Invalid simulation: Amount must be ≤ 25,000 and period ≤ 36 months.';
          } else {
            this.error = 'Failed to load offer. Please try again.';
          }
          this.snackBar.open(this.error, 'Close', { duration: 3000 });
          this.isLoading = false;
          console.error('Error fetching loan offer:', err);
        },
      });
  }

  applyForLoan(): void {
    if (!this.offer) {
      this.snackBar.open('No offer selected', 'Close', { duration: 3000 });
      return;
    }

    const loanDetails = JSON.parse(localStorage.getItem('loanDetails') || '{}');

    // Save selected offer to backend
    this.loanAppService.saveTempContext(loanDetails, this.offer).subscribe({
      next: (response) => {
        sessionStorage.setItem('loanContext', JSON.stringify({
          loanSimulation: loanDetails,
          selectedOffer: this.offer,
        }));
        sessionStorage.setItem('selectedOffer', JSON.stringify(this.offer));

        if (this.authService.isAuthenticated()) {
          this.loanAppService.saveContext(loanDetails, this.offer).subscribe({
            next: (res) => {
              this.loanAppService.setDraftId(res.sessionId);
              this.router.navigate(['/loan-application/personal-info']);
            },
            error: (err) => {
              console.error('Failed to save context:', err);
              this.snackBar.open('Failed to save offer', 'Close', { duration: 3000 });
            },
          });
        } else {
          this.router.navigate(['/login'], {
            state: {
              isLoanApplication: true,
              loanContext: {
                loanSimulation: loanDetails,
                selectedOffer: this.offer,
              },
            },
          });
        }
      },
      error: (err) => {
        console.error('Failed to save temp context:', err);
        this.snackBar.open('Failed to save offer', 'Close', { duration: 3000 });
      },
    });
  }
}