import { Component, OnInit, AfterViewInit } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule, NgForm } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { LoanSimulationService } from '../services/loan-simulation.service';
import { HeaderComponent } from '../header/header.component';
import { gsap } from 'gsap';

@Component({
  selector: 'app-loan-simulation',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './loan-simulation.component.html',
  styleUrls: ['./loan-simulation.component.css'],
})
export class LoanSimulationComponent implements OnInit, AfterViewInit {
  // Form fields with initial values
  loanAmount: number | null = 10000; // Default value between 1000-25000
  repaymentPeriod: number | null = 12; // Default value between 1-36
  monthlyIncome: number | null = null;
  purchasePurpose: string = '';
  insurance: boolean = false; // Toggle defaults to false (No insurance)
  customPurpose: string = '';
  error: string | null = null;



  constructor(
    private router: Router,
    private loanSimulationService: LoanSimulationService
  ) {}

  ngOnInit() {
    this.resetForm();
}

  ngAfterViewInit() {
    // GSAP Animations - Only trigger if the elements are present
    this.initAnimations();
  }

  private initAnimations(): void {
    // Check if the .loan-details element exists
    const loanDetailsElement = document.querySelector('.loan-details');
    if (loanDetailsElement) {
      gsap.from(loanDetailsElement, {
        opacity: 0,
        y: 50,
        duration: 1,
        ease: 'power3.out',
      });
    } else {
      console.warn('Element .loan-details not found for animation');
    }

    // Check if any step elements exist and animate
    const stepElements = document.querySelectorAll('.progress-indicator .step');
    if (stepElements.length > 0) {
      gsap.from(stepElements, {
        opacity: 0,
        scale: 0.8,
        stagger: 0.2,
        duration: 0.5,
        ease: 'back.out(1.7)',
      });
    } else {
      console.warn('No step elements found for animation');
    }
  }

  private resetForm(): void {
    this.loanAmount = 10000;
    this.repaymentPeriod = 12;
    this.monthlyIncome = null;
    this.purchasePurpose = '';
    this.insurance = false;
    this.customPurpose = '';
    this.error = null;
    localStorage.removeItem('loanDetails');
    localStorage.removeItem('loanSimulationData');
    sessionStorage.removeItem('selectedOffer');
    sessionStorage.removeItem('loanContext');
    sessionStorage.removeItem('tempContext');
    console.log('Reset loan simulation form and storage');
}

  // Generic field update handler
  updateField(field: keyof LoanSimulationComponent, event: Event): void {
    const target = event.target as HTMLInputElement;
    const value = target.value.trim();

    if (field === 'loanAmount' || field === 'monthlyIncome' || field === 'repaymentPeriod') {
      this.handleNumericFieldUpdate(field, value);
    } else {
      (this as any)[field] = value;
    }
  }

  private handleNumericFieldUpdate(field: string, value: string): void {
    const numericValue = parseInt(value, 10);
    
    // Special handling for loan amount with range validation
    if (field === 'loanAmount') {
      this.loanAmount = !isNaN(numericValue) && numericValue >= 1000 && numericValue <= 25000 
        ? numericValue 
        : null;
      return;
    }
    
    // Special handling for repayment period with range validation
    if (field === 'repaymentPeriod') {
      this.repaymentPeriod = !isNaN(numericValue) && numericValue >= 1 && numericValue <= 36 
        ? numericValue 
        : null;
      return;
    }
    
    // Default numeric field handling
    (this as any)[field] = !isNaN(numericValue) ? numericValue : null;
  }

  // Specific handler for manual loan amount updates
  updateLoanAmountManual(event: Event): void {
    const target = event.target as HTMLInputElement;
    const value = parseInt(target.value, 10);
    this.loanAmount = !isNaN(value) && value >= 1000 && value <= 25000 ? value : null;
  }

  // Handler for slider updates
  updateLoanAmount(event: Event): void {
    const target = event.target as HTMLInputElement;
    const value = parseInt(target.value, 10);
    this.loanAmount = !isNaN(value) ? value : null;
  }

  // Calculate estimated payment (safe with null checks)
  calculateEstimatedPayment(): number {
    if (!this.loanAmount || !this.repaymentPeriod) return 0;
    
    const principal = this.loanAmount;
    const months = this.repaymentPeriod;
    const interestRate = 0.08; // Example 8% annual rate
    const monthlyRate = interestRate / 12;
    
    // Monthly payment formula: P * r * (1+r)^n / ((1+r)^n - 1)
    return principal * monthlyRate * Math.pow(1 + monthlyRate, months) / 
           (Math.pow(1 + monthlyRate, months) - 1);
  }

  // Main form submission handler with comprehensive validation
  async goToOffers(): Promise<void> {
    try {
      // Validate all fields
      const validationResult = this.validateForm();
      if (!validationResult.isValid) {
        alert(validationResult.errorMessage);
        return;
      }

      // Prepare and save loan details
      const loanDetails = this.prepareLoanDetails();
      await this.processLoanSimulation(loanDetails);
      
    } catch (error) {
      console.error('❌ Error in loan simulation:', error);
      alert('An unexpected error occurred. Please try again.');
    }
  }

  // Comprehensive form validation
  private validateForm(): { isValid: boolean, errorMessage: string } {
    const errors: string[] = [];

    // Loan amount validation
    if (this.loanAmount === null || isNaN(this.loanAmount)) {
      errors.push('- Loan amount is required');
    } else if (this.loanAmount < 1000 || this.loanAmount > 25000) {
      errors.push('- Loan amount must be between $1,000 and $25,000');
    }

    // Repayment period validation
    if (this.repaymentPeriod === null || isNaN(this.repaymentPeriod)) {
      errors.push('- Repayment period is required');
    } else if (this.repaymentPeriod < 1 || this.repaymentPeriod > 36) {
      errors.push('- Repayment period must be between 1 and 36 months');
    }

    // Monthly income validation
    if (this.monthlyIncome === null || isNaN(this.monthlyIncome)) {
      errors.push('- Monthly income is required');
    } else if (this.monthlyIncome < 500) {
      errors.push('- Monthly income must be at least $500');
    }

    // Purchase purpose validation
    if (!this.purchasePurpose) {
      errors.push('- Please select a loan purpose');
    } else if (this.purchasePurpose === 'other' && !this.customPurpose.trim()) {
      errors.push('- Please specify your loan purpose');
    }

    // Insurance validation
    if (this.insurance === undefined || this.insurance === null) {
      errors.push('- Please confirm your insurance selection');
    }
    return {
      isValid: errors.length === 0,
      errorMessage: errors.length > 0 
        ? `Please correct the following errors:\n${errors.join('\n')}` 
        : ''
    };
  }

  // Prepare loan details object
  private prepareLoanDetails(): any {
    return {
      loanAmount: this.loanAmount,
      repaymentPeriod: this.repaymentPeriod,
      monthlyIncome: this.monthlyIncome,
      purchasePurpose: this.purchasePurpose === 'other' && this.customPurpose 
        ? this.customPurpose 
        : this.purchasePurpose,
      insurance: this.insurance
    };
  }

  // Process loan simulation with service
  private async processLoanSimulation(loanDetails: any): Promise<void> {
    localStorage.setItem('loanDetails', JSON.stringify(loanDetails));

    const response = await this.loanSimulationService.simulateLoan(loanDetails).toPromise();
    console.log('✅ Loan simulation successful:', response);
    this.router.navigate(['/offers']);
  }

  // Navigation back to home
  goToHome(): void {
    this.router.navigate(['/']);
  }
}
