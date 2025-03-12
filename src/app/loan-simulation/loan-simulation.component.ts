import { Component } from '@angular/core';
import { Router } from '@angular/router'; // Import Router
import { FormsModule } from '@angular/forms';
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
  loanAmount: number = 25000;  // Default loan amount
  repaymentPeriod: string = '6';  // Default repayment period (6 months)
  monthlyIncome: number | null = null;  // Default monthly income is null
  purchasePurpose: string = '';  // Free-text input for purchase purpose
  insurance: string = 'no';  // Insurance (yes/no)

  constructor(private router: Router) {}

  // Update loan amount when the slider changes
  updateLoanAmount(event: Event) {
    const target = event.target as HTMLInputElement;
    this.loanAmount = parseInt(target.value, 10);
  }

  // Update loan amount manually
  updateLoanAmountManual(event: Event) {
    const target = event.target as HTMLInputElement;
    this.loanAmount = parseInt(target.value, 10);
  }

  // Navigate to Offers Page
  goToOffers() {
    this.router.navigate(['/offers']);
  }

  // Navigate to Homepage
  goToHome() {
    this.router.navigate(['/']);
  }
}
