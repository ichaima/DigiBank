import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-archive',
  imports: [CommonModule, FormsModule, RouterModule], // Now correctly placed
  templateUrl: './archive.component.html',
  styleUrl: './archive.component.css'
})
export class ArchiveComponent {
  archivedApplications = [
    {
      applicant: 'Ashlyn Cas',
      amount: '25,000 TND',
      date: 'Jan 15, 2025',
      status: 'approved',
    },
    {
      applicant: 'Jodie Mac',
      amount: '35,000 TND',
      date: 'Jan 10, 2025',
      status: 'rejected',
    },
  ];
}

