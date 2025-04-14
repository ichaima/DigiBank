import { Component } from '@angular/core';
import { Router } from '@angular/router'; 
import { FormsModule } from '@angular/forms';
import { LoanSimulationService } from '../services/loan-simulation.service';
import { CommonModule } from '@angular/common';
import { HeaderComponent } from '../header/header.component';
import { FooterComponent } from '../footer/footer.component';

@Component({
  selector: 'app-loan-simulation',
  standalone: true,
  imports: [FormsModule, CommonModule, HeaderComponent, FooterComponent],
  templateUrl: './loan-simulation.component.html',
  styleUrls: ['./loan-simulation.component.css']
})
export class LoanSimulationComponent {
  loanAmount: number | null = null;
  repaymentPeriod: number | null = null;
  monthlyIncome: number | null = null;
  purchasePurpose: string = '';
  insurance: string = '';

  constructor(
    private router: Router,
    private loanSimulationService: LoanSimulationService
  ) {}

  updateField(field: keyof LoanSimulationComponent, event: Event) {
    const target = event.target as HTMLInputElement;
    const value = target.value.trim();

    if (field === 'loanAmount' || field === 'monthlyIncome' || field === 'repaymentPeriod') {
      const numericValue = parseInt(value, 10);
      (this as any)[field] = !isNaN(numericValue) ? numericValue : null;
    } else {
      (this as any)[field] = value;
    }
    console.log(` Updated ${field}:`, (this as any)[field]);
  }
  updateLoanAmountManual(event: Event) {
    const target = event.target as HTMLInputElement;
    const value = parseInt(target.value, 10);
    this.loanAmount = !isNaN(value) ? value : null;
    console.log(' Manual Loan Amount Updated:', this.loanAmount);
  }
  
  updateLoanAmount(event: Event) {
    const target = event.target as HTMLInputElement;
    const value = parseInt(target.value, 10);
    this.loanAmount = !isNaN(value) ? value : null;
    console.log(' Slider Loan Amount Updated:', this.loanAmount);
  }
  

  goToOffers() {
    if (!this.loanAmount || !this.repaymentPeriod || !this.monthlyIncome || !this.purchasePurpose || !this.insurance) {
      alert('Please fill out all fields before proceeding.');
      return;
    }

    const loanDetails = {
      loanAmount: this.loanAmount,
      repaymentPeriod: this.repaymentPeriod,
      monthlyIncome: this.monthlyIncome,
      purchasePurpose: this.purchasePurpose,
      insurance: this.insurance
    };
  
    console.log("📤 Submitting loan details:", loanDetails);
  
    // ✅ Make sure we store it properly
    localStorage.setItem('loanDetails', JSON.stringify(loanDetails));
  
    this.loanSimulationService.simulateLoan(loanDetails).subscribe(
      (response) => {
        console.log("✅ Loan simulation response:", response);
  
        // ✅ Double-check if localStorage has correct data
        console.log("📌 Stored in localStorage:", localStorage.getItem('loanDetails'));
  
        this.router.navigate(['/offers']); // Redirect to Offers page
      },
      (error) => {
        console.error("❌ Loan simulation error:", error);
      }
    );
  }

  goToHome() {
    this.router.navigate(['/']);
  }
}