import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 

@Component({
  selector: 'app-user-dashboard',
  imports: [FormsModule, RouterModule],
  templateUrl: './user-dashboard.component.html',
  styleUrl: './user-dashboard.component.css'
})
export class UserDashboardComponent {
  // Example data (replace with actual data from your service or state management)
  recentApplications = [
    {
      id: '#APP-2025-001',
      type: 'Personal Loan',
      amount: '50.000 TND',
      status: 'Approved',
      lastUpdate: 'Jan 15, 2025'
    },
    {
      id: '#APP-2025-002',
      type: 'Personal Loan',
      amount: '100.000 TND',
      status: 'Under Review',
      lastUpdate: 'Jan 10, 2025'
    }
  ];

  timelineEvents = [
    {
      date: 'Jan 20, 2025 - 10:30 AM',
      event: 'Personal Loan Application Submitted'
    },
    {
      date: 'Jan 15, 2025 - 2:45 PM',
      event: 'Personal Loan Application Approved'
    }
  ];
}