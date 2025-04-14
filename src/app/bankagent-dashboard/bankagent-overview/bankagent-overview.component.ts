import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-bankagent-overview',
  imports: [FormsModule,CommonModule, RouterModule],
  templateUrl: './bankagent-overview.component.html',
  styleUrl: './bankagent-overview.component.css'
})
export class BankagentOverviewComponent {
  recentApplications = [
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
