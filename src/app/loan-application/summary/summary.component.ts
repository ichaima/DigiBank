import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
import { CommonModule } from '@angular/common';


@Component({
  selector: 'app-summary',
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './summary.component.html',
  styleUrls: ['./summary.component.css']
})
export class SummaryComponent {
  // Example data (replace with actual data from your service or state management)
  fullName: string = 'Shayma Baraket';
  nationalId: string = '12345678';
  address: string = 'BK, St 20, Nabeul';
  employer: string = 'Orange TN';
  annualIncome: number = 120000;
  loanType: string = 'Personal Loan';
  interestRate: number = 12.99;
  loanAmount: number = 25000;
  uploadedDocuments: string[] = [
    'Proof of ID.pdf',
    'Proof of Address.pdf',
    'Income verification.pdf',
    'Bank Statements.pdf',
    'Credit History.pdf'
  ];
  agreeToTerms: boolean = false;

  constructor(private router: Router) {}

  onSubmit() {
    // Handle form submission
    console.log('Application submitted!');
    this.router.navigate(['/loan-application/submission']); // Navigate to a confirmation page
  }

  goBackToEdit() {
    this.router.navigate(['/loan-application/financial-info']); // Navigate back to edit
  }
}
