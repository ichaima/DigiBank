import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { LoanApplicationService } from '@app/services/loan-application.service';
import { MatIconModule } from '@angular/material/icon';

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
  imports: [CommonModule, RouterModule, MatIconModule],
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
          this.router.navigate([route], { 
            queryParams: { draftId },
            state: { fromDrafts: true }
          });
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
    if (confirm('Are you sure you want to delete this draft? This action cannot be undone.')) {
      this.loanAppService.deleteDraft(draftId).subscribe({
        next: () => {
          this.loadDrafts();
        },
        error: (err) => {
          console.error('Failed to delete draft:', err);
        },
      });
    }
  }

  getProgress(step: number): number {
    return Math.round((step / 3) * 100);
  }

  getStepName(step: number): string {
    const steps = {
      1: 'Personal Information',
      2: 'Employment Details',
      3: 'Financial Information'
    };
    return steps[step as keyof typeof steps] || 'Step ' + step;
  }

  getPurposeDisplayName(purposeKey: string): string {
    const purposeMap: Record<string, string> = {
      'debt_consolidation': 'Debt Consolidation',
      'home_improvement': 'Home Improvement',
      'medical': 'Medical Expenses',
      'education': 'Education',
      'other': 'Other Purpose'
    };
    return purposeMap[purposeKey] || purposeKey;
  }
}