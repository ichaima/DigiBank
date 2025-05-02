import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { LoanApplicationService } from '../../services/loan-application.service';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
import { CommonModule } from '@angular/common';
import { forkJoin, take } from 'rxjs';
import { MatIconModule } from '@angular/material/icon'; 
import { DocumentPreviewComponent } from '../document-preview/document-preview.component';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

interface Document {
  type: string;
  name: string;
  url: SafeUrl | string;
  thumbnail?: SafeUrl | string;
  extension?: string;
  rawFile?: any;
}

@Component({
  selector: 'app-summary',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule, 
    RouterModule, 
    MatIconModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './summary.component.html',
  styleUrls: ['./summary.component.css'],
})
export class SummaryComponent implements OnInit {
  simulationData: any = {};
  personalInfo: any = {};
  employmentInfo: any = {};
  financialInfo: any = {};
  uploadedDocuments: Document[] = [];
  agreeToTerms: boolean = false;
  isLoading: boolean = true;

  constructor(
    public router: Router,
    private loanAppService: LoanApplicationService,
    private dialog: MatDialog,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit() {
    this.loadApplicationSummary();
  }

  private loadApplicationSummary() {
    this.loanAppService.getSummary().subscribe({
      next: (response) => {
        const data = response.data || {};
        this.processResponseData(data);
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading summary:', err);
        this.handleError('Failed to load summary');
      }
    });
  }

  private processResponseData(data: any) {
    this.simulationData = {
      loanSimulation: data.loanSimulation || {},
      selectedOffer: data.selectedOffer || {},
      purchasePurpose: data.loanSimulation?.purchasePurpose || '', // Get from loanSimulation
      insurance: data.loanSimulation?.insurance || false
    };
    
    this.personalInfo = data.stepData?.step1 || {};
    this.employmentInfo = data.stepData?.step2 || {};
    this.financialInfo = data.stepData?.step3 || {};
    this.processDocuments(data.documents || []);
  }

  private processDocuments(documents: any[]) {
    this.uploadedDocuments = documents.map((doc) => {
      const fileUrl = doc.fileUrl.startsWith('http') ? doc.fileUrl : `http://localhost:9090${doc.fileUrl}`;
      const extension = (doc.originalName || doc.fileName)?.split('.').pop()?.toLowerCase() || 'pdf';
      
      return {
        type: doc.type || 'Unknown',
        name: doc.originalName || doc.fileName || 'Unnamed file',
        url: this.sanitizer.bypassSecurityTrustUrl(fileUrl),
        extension,
        rawFile: null,
        thumbnail: `assets/img/${extension === 'pdf' ? 'pdf-icon' : 'file-icon'}.png`,
      };
    });
  }

  private handleError(message: string) {
    this.isLoading = false;
    this.router.navigate(['/error'], {
      state: { message }
    });
  }

  get loanDetails() {
    const offer = this.simulationData.selectedOffer || {};
    return {
      amount: offer.loanAmount || null,
      interestRate: offer.interestRate || null,
      term: offer.repaymentPeriod || null,
      monthlyPayment: offer.monthlyPayment || null,
      totalRepayment: offer.totalRepayment || null,
      bankName: offer.bankName || null,
    };
  }

  get formattedIncome() {
    return this.employmentInfo?.monthlyIncome
      ? new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
          minimumFractionDigits: 2,
        }).format(this.employmentInfo.monthlyIncome)
      : 'Not provided';
  }

  get formattedExpenses() {
    return this.financialInfo?.monthlyExpenses
      ? new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
          minimumFractionDigits: 2,
        }).format(this.financialInfo.monthlyExpenses)
      : 'Not provided';
  }

  get formattedDOB() {
    return this.personalInfo?.dateOfBirth
      ? new Date(this.personalInfo.dateOfBirth).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      : 'Not provided';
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

// In summary.component.ts
previewDocument(doc: Document) {
  // Get the URL string - no need to check instanceof SafeUrl
  const url = typeof doc.url === 'string' ? doc.url : 
             (doc.url as any).changingThisBreaksApplicationSecurity || '';
  
  this.dialog.open(DocumentPreviewComponent, {
    data: {
      title: doc.name,
      url: url,
      type: doc.extension,
    },
    width: '80%',
    maxHeight: '90vh',
    panelClass: 'document-preview-dialog',
    ariaLabel: 'Document preview',
    disableClose: false,
    autoFocus: false
  });
}

  goBackToEdit() {
    this.router.navigate(['/loan-application/personal-info']);
  }

  onSubmit() {
    if (!this.agreeToTerms || this.isLoading) return;

    this.isLoading = true;
    const submissionData = this.prepareSubmissionData();

    this.loanAppService.submitApplication(submissionData).subscribe({
      next: (response: any) => {
        this.handleSubmissionSuccess(response, submissionData);
      },
      error: (err) => {
        this.handleError('Failed to submit application');
      }
    });
  }

  private prepareSubmissionData() {
    return {
      personal: { ...this.personalInfo },
      loan: {
        ...this.loanDetails,
        ...this.simulationData.selectedOffer,
        purchasePurpose: this.simulationData.purchasePurpose,
        insurance: this.simulationData.insurance
      },
      employment: { ...this.employmentInfo },
      financial: { ...this.financialInfo },
    };
  }

  private handleSubmissionSuccess(response: any, submissionData: any) {
    const applicationId = response.applicationId;
    this.isLoading = false;
    this.router.navigate(['/loan-application/submission'], {
      state: {
        applicationData: submissionData,
        applicationId: applicationId,
      },
    });
  }
}