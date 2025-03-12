import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
import { CommonModule } from '@angular/common';


@Component({
  selector: 'app-applications',
  imports: [FormsModule,CommonModule, RouterModule],
  templateUrl: './applications.component.html',
  styleUrl: './applications.component.css'
})
export class ApplicationsComponent {
  constructor(private router: Router) {}

  applications = [
    {
      id: '12345',
      type: 'Personal Loan',
      amount: '25,000 TND',
      term: '36 Months',
      status: 'pending',
      date: 'Jan 15, 2025',
      actions: ['View Details']
    },
    {
      id: '12344',
      type: 'Personal Loan',
      amount: '450,000 TND',
      term: '360 Months',
      status: 'approved',
      date: 'Jan 10, 2025',
      actions: ['Sign Contract', 'View Schedule']
    },
    {
      id: '12343',
      type: 'Personal Loan',
      amount: '100,000 TND',
      term: '60 Months',
      status: 'rejected',
      date: 'Jan 5, 2025',
      actions: ['View Explanation']
    }
  ];

  navigateToDetails(id: string) {
    this.router.navigate(['/user-dashboard/applications', id]);
  }

  navigateToSignContract(id: string) {
    this.router.navigate(['/user-dashboard/applications/sign-contract', id]);
  }

  navigateToViewSchedule(id: string) {
    this.router.navigate(['/user-dashboard/applications/view-schedule', id]);
  }

  navigateToViewExplanation(id: string) {
    this.router.navigate(['/user-dashboard/applications/view-explanation', id]);
  }
}