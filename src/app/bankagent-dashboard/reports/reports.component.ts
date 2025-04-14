import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';


@Component({
  selector: 'app-reports',
  imports: [FormsModule,CommonModule, RouterModule],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.css'
})
export class ReportsComponent {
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
    this.router.navigate(['/bankagent-dashboard/reports', id]);
  }
}
