import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 

@Component({
  selector: 'app-financial-info',
  imports: [FormsModule, RouterModule],
  templateUrl: './financial-info.component.html',
  styleUrls: ['./financial-info.component.css']
})
export class FinancialInfoComponent {
  primaryBank: string = '';
  bankAccount: string = '';
  monthlyExpenses: number | null = null;
  existingLoans: string = '';
  otherLiabilities: string = '';
  monthlyIncome: number | null = null;

  constructor(private router: Router) {}

  onSubmit() {
    // Save the data and navigate to the next step
    this.router.navigate(['/loan-application/summary']);
  }

  goBack() {
    this.router.navigate(['/loan-application/employment-info']);
  }
}
