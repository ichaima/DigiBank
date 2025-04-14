import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-bankagent-applications',
  imports: [FormsModule,CommonModule, RouterModule],
  templateUrl: './bankagent-applications.component.html',
  styleUrl: './bankagent-applications.component.css'
})
export class BankagentApplicationsComponent {
  applications = [
    {
      id: '12345',
      applicant: 'Ashlyn Cas',
      amount: '25,000 TND',
      date: 'Feb 16, 2025',
      status: 'pending',
    },
    {
      id: '12346',
      applicant: 'Jodie Mac',
      amount: '35,000 TND',
      date: 'Feb 15, 2025',
      status: 'approved',
    },
  ];

  constructor(private router: Router) {}

  viewApplication(id: string) {
    this.router.navigate(['/bankagent-dashboard/applications', id]);
  }
}