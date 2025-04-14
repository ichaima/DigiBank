import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
@Component({
  selector: 'app-admin-reports',
  imports: [CommonModule,FormsModule, RouterModule],
  templateUrl: './admin-reports.component.html',
  styleUrl: './admin-reports.component.css'
})
export class AdminReportsComponent {
  reports = [
    {
      id: 'RPT-001',
      user: 'Ashlyn Cas',
      issue: 'Loan application stuck in pending',
      date: 'Feb 16, 2025',
      status: 'pending',
    },
    {
      id: 'RPT-002',
      user: 'Jodie Mac',
      issue: 'Unable to upload documents',
      date: 'Feb 15, 2025',
      status: 'resolved',
    },
  ];

  constructor(private router: Router) {}

  viewReport(id: string) {
    this.router.navigate(['/admin-report-details', id]);
  }
}