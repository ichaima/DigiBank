import { Component , OnInit } from '@angular/core';
import { Router } from '@angular/router'; 
import { RouterModule } from '@angular/router'; 
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { AuthService } from '../services/auth.service';
import { HeaderComponent } from '../header/header.component';
import { FooterComponent } from '../footer/footer.component';
import { LoanSimulationService } from '../services/loan-simulation.service';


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
  imports: [HeaderComponent, FooterComponent, RouterModule , CommonModule], 
  templateUrl: './offers.component.html',
  styleUrls: ['./offers.component.css']
})
export class OffersComponent implements OnInit {
  offers: LoanOffer[] = [];
  loanDetails: LoanDetails | null = null;
  isLoading: boolean = true;
  error: string | null = null;

  constructor(
    private router: Router, 
    private authService: AuthService, 
    private http: HttpClient,
    private loanSimulationService: LoanSimulationService

  ) {}

  ngOnInit(): void {
    const loanDetailsStr = localStorage.getItem('loanDetails');
    
    if (!loanDetailsStr) {
      this.error = 'Missing loan details';
      this.router.navigate(['/loan-simulation']);
      return;
    }

    try {
      this.loanDetails = JSON.parse(loanDetailsStr);
      
      if (!this.loanDetails || 
          !this.loanDetails.loanAmount || 
          !this.loanDetails.repaymentPeriod) {
        throw new Error('Invalid loan details');
      }

      this.fetchOffers();
    } catch (err) {
      this.error = 'Invalid loan details format';
      this.router.navigate(['/loan-simulation']);
    }
  }

  fetchOffers(): void {
    if (!this.loanDetails) return;

    const { loanAmount, repaymentPeriod, monthlyIncome, insurance } = this.loanDetails;
    
    this.http.get<LoanOffer[]>(
      `http://localhost:9090/api/offers/${loanAmount}/${repaymentPeriod}/${monthlyIncome}/${insurance}`
    ).subscribe({
      next: (data) => {
        this.offers = data;
        this.isLoading = false;
      },
      error: (err) => {
        this.error = 'Failed to load offers. Please try again.';
        this.isLoading = false;
        console.error('Error fetching loan offers', err);
      }
    });
  }

  applyForLoan(offer: LoanOffer): void {
    // Get simulation data from localStorage
    const loanDetails = JSON.parse(localStorage.getItem('loanDetails') || '{}');
    
    // Store in sessionStorage as fallback
    sessionStorage.setItem('loanContext', JSON.stringify({
      loanSimulation: loanDetails,
      selectedOffer: offer
    }));
    
    // Also store just the offer (for existing flows)
    sessionStorage.setItem('selectedOffer', JSON.stringify(offer));
    
    this.router.navigate(['/login'], { 
      state: { 
        isLoanApplication: true,
        loanContext: {
          loanSimulation: loanDetails,
          selectedOffer: offer
        }
      }
    });
  }
} 