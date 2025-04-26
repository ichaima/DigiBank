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
  imports: [CommonModule, FormsModule, RouterModule, MatIconModule],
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
    console.log('Initializing summary component');
    this.loanAppService.getSummary().subscribe({
      next: (response) => {
        console.log('Summary response:', JSON.stringify(response, null, 2));
        const data = response.data || {};
        this.simulationData = {
          loanSimulation: data.loanSimulation || {},
          selectedOffer: data.selectedOffer || {},
        };
        this.personalInfo = data.stepData?.step1 || {};
        this.employmentInfo = data.stepData?.step2 || {};
        this.financialInfo = data.stepData?.step3 || {};
        this.processDocuments(data.documents || []);
        this.isLoading = false;
        console.log('Parsed data:', {
          simulationData: this.simulationData,
          personalInfo: this.personalInfo,
          employmentInfo: this.employmentInfo,
          financialInfo: this.financialInfo,
          uploadedDocuments: this.uploadedDocuments,
        });
      },
      error: (err) => {
        console.error('Error loading summary:', err);
        this.isLoading = false;
        this.router.navigate(['/error'], {
          state: { message: 'Failed to load summary' },
        });
      },
    });
  }

  private processDocuments(documents: any[]) {
    this.uploadedDocuments = documents.map((doc) => {
      const fileUrl = doc.fileUrl.startsWith('http') ? doc.fileUrl : `http://localhost:9090${doc.fileUrl}`;
      console.log('Processing document:', doc);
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
    console.log('Processed documents:', this.uploadedDocuments);
  }

  get loanDetails() {
    const offer = this.simulationData.selectedOffer || {};
    console.log('loanDetails offer:', offer);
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

  previewDocument(doc: Document) {
    this.dialog.open(DocumentPreviewComponent, {
      data: {
        title: doc.name,
        url: doc.url,
        type: doc.extension,
      },
      width: '80%',
      maxHeight: '90vh',
    });
  }

  goBackToEdit() {
    this.router.navigate(['/loan-application']);
  }

  onSubmit() {
    if (!this.agreeToTerms || this.isLoading) return;

    this.isLoading = true;
    const submissionData = {
      personal: { ...this.personalInfo },
      loan: {
        ...this.loanDetails,
        ...this.simulationData.selectedOffer,
      },
      employment: { ...this.employmentInfo },
      financial: { ...this.financialInfo },
    };

    this.loanAppService.submitApplication(submissionData).subscribe({
      next: (response: any) => {
        const applicationId = response.applicationId;
        console.log('Final submission data:', submissionData);
        this.isLoading = false;
        this.router.navigate(['/loan-application/submission'], {
          state: {
            applicationData: submissionData,
            applicationId: applicationId,
          },
        });
      },
      error: (err) => {
        console.error('Failed to submit:', err);
        this.isLoading = false;
        this.router.navigate(['/error'], {
          state: { message: 'Failed to submit application' },
        });
      },
    });
  }
}