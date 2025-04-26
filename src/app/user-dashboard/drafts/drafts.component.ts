import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
import { CommonModule } from '@angular/common';
import { LoanApplicationService } from '@app/services/loan-application.service';


interface Document {
  type: string;
  fileName: string;
  fileUrl: string;
  uploadedAt: string;
}

interface Draft {
  draftId: string;
  stepData: any;
  currentStep: number;
  createdAt: string;
  documents: Document[];
}

@Component({
  selector: 'app-drafts',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterModule],
  templateUrl: './drafts.component.html',
  styleUrls: ['./drafts.component.css'],
})
export class DraftsComponent implements OnInit {
  drafts: Array<{
    id: string;
    step: number;
    created: Date;
    stepData: any;
    documents: any[];
  }> = [];

  constructor(
    private loanAppService: LoanApplicationService,
    private router: Router
  ) {}

  ngOnInit() {
    this.loadDrafts();
  }

  loadDrafts() {
    this.loanAppService.getDrafts().subscribe({
      next: (drafts) => {
        this.drafts = drafts.map((d) => ({
          id: d.draftId,
          step: d.currentStep,
          created: new Date(d.createdAt),
          stepData: d.stepData || {},
          documents: d.documents || [],
        }));
      },
      error: (err) => {
        console.error('Failed to load drafts:', err);
        this.drafts = [];
      },
    });
  }

  resumeDraft(step: number, draftId: string) {
    const stepRouteMap: { [key: number]: string } = {
      1: '/loan-application/personal-info',
      2: '/loan-application/employment-info',
      3: '/loan-application/financial-info',
    };

    const route = stepRouteMap[step];
    if (route) {
      this.loanAppService.restoreDraft(draftId).subscribe({
        next: () => {
          this.router.navigate([route], { queryParams: { draftId } });
        },
        error: (err) => {
          console.error('Failed to restore draft:', err);
        },
      });
    } else {
      console.error('Invalid step:', step);
    }
  }

  deleteDraft(draftId: string) {
    this.loanAppService.deleteDraft(draftId).subscribe({
      next: () => {
        this.loadDrafts();
      },
      error: (err) => {
        console.error('Failed to delete draft:', err);
      },
  });
  }

  getProgress(step: number): number {
    return Math.round((step / 3) * 100); // Adjusted for 3 steps
  }
}