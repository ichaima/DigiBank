import { Component, OnInit } from '@angular/core';
import { LoanApplicationService } from '../../services/loan-application.service';
import { AuthService } from '../../services/auth.service';
import { Router, RouterModule } from '@angular/router';
import { animate, state, style, transition, trigger } from '@angular/animations';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface Document {
  type: string;
  fileName: string;
  fileUrl: string;
  uploadedAt?: string;
}

interface LoanApplication {
  id: number;
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'ADDITIONAL_INFO_REQUIRED' | 'CONTRACT_PENDING';
  submissionDate: string;
  loanAmount: number;
  interestRate: number;
  monthlyPayment: number;
  repaymentPeriod: number;
  totalRepayment: number;
  bankName: string;
  fullName?: string;
  documents?: Document[];
  lastUpdated?: string;
  reviewComments?: string;
  isExpanded?: boolean;
  contractUrl?: string;
}

@Component({
  selector: 'app-applications',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './applications.component.html',
  styleUrls: ['./applications.component.css'],
  providers: [DatePipe],
  animations: [
    trigger('detailExpand', [
      state('collapsed', style({height: '0px', minHeight: '0', opacity: 0})),
      state('expanded', style({height: '*', opacity: 1})),
      transition('expanded <=> collapsed', animate('300ms cubic-bezier(0.4, 0.0, 0.2, 1)')),
    ]),
    trigger('statusChange', [
      transition('* => *', [
        style({ opacity: 0.5, transform: 'scale(0.95)' }),
        animate('300ms ease-out', style({ opacity: 1, transform: 'scale(1)' }))
      ])
    ])
  ]
})
export class ApplicationsComponent implements OnInit {
  applications: LoanApplication[] = [];
  isLoading = true;
  expandedApplication: LoanApplication | null = null;

  statusIcons = {
    SUBMITTED: 'far fa-paper-plane text-blue-500',
    UNDER_REVIEW: 'fas fa-search-dollar text-purple-500 animate-pulse',
    APPROVED: 'fas fa-check-circle text-green-500',
    REJECTED: 'fas fa-times-circle text-red-500',
    ADDITIONAL_INFO_REQUIRED: 'fas fa-info-circle text-amber-500',
    CONTRACT_PENDING: 'fas fa-file-signature text-indigo-500'
  };

  statusColors = {
    SUBMITTED: 'bg-blue-100 text-blue-800',
    UNDER_REVIEW: 'bg-purple-100 text-purple-800',
    APPROVED: 'bg-green-100 text-green-800',
    REJECTED: 'bg-red-100 text-red-800',
    ADDITIONAL_INFO_REQUIRED: 'bg-amber-100 text-amber-800',
    CONTRACT_PENDING: 'bg-indigo-100 text-indigo-800'
  };

  constructor(
    private loanAppService: LoanApplicationService,
    private authService: AuthService,
    private router: Router,
    private snackBar: MatSnackBar,
    private datePipe: DatePipe
  ) {}

  ngOnInit(): void {
    this.loadApplications();
  }

  loadApplications(): void {
    this.isLoading = true;
    this.loanAppService.getAllSubmissions().subscribe({
      next: (response: any) => {
        if (response.data && Array.isArray(response.data)) {
          this.applications = response.data.map((appData: any) => ({
            id: appData.applicationId,
            status: appData.status || 'SUBMITTED',
            submissionDate: appData.submissionDate,
            loanAmount: appData.loanAmount,
            interestRate: appData.interestRate,
            monthlyPayment: appData.monthlyPayment,
            repaymentPeriod: appData.repaymentPeriod,
            totalRepayment: appData.totalRepayment,
            bankName: appData.bankName,
            fullName: appData.fullName || appData.userName,
            documents: this.extractDocuments(appData),
            lastUpdated: appData.lastUpdated || appData.submissionDate,
            reviewComments: appData.reviewComments,
            contractUrl: appData.contractUrl,
            isExpanded: false
          })).sort((a: LoanApplication, b: LoanApplication) => 
            new Date(b.submissionDate).getTime() - new Date(a.submissionDate).getTime()
          );
        }
        this.isLoading = false;
      },
      error: (err: Error) => {
        console.error('Failed to load applications:', err);
        this.snackBar.open('Failed to load applications. Please try again.', 'Close', {
          duration: 5000,
          panelClass: ['error-snackbar']
        });
        this.isLoading = false;
      }
    });
  }

  private extractDocuments(appData: any): Document[] {
    const documents: Document[] = [];
    
    if (!appData.stepData) return documents;

    try {
      const docTypes = [
        { key: 'idCardMetadata', name: 'ID Document' },
        { key: 'payslipMetadata', name: 'Payslip' },
        { key: 'bankStatementMetadata', name: 'Bank Statement' }
      ];

      const stepData = appData.stepData;
      
      docTypes.forEach(docType => {
        const stepNum = docTypes.indexOf(docType) + 1;
        const step = stepData[`step${stepNum}`];
        if (step && step[docType.key]) {
          const metadata = step[docType.key];
          if (metadata.fileName && metadata.fileUrl) {
            documents.push({
              type: docType.name,
              fileName: metadata.fileName,
              fileUrl: metadata.fileUrl,
              uploadedAt: metadata.uploadedAt || metadata.uploadDate
            });
          }
        }
      });
    } catch (e) {
      console.error('Error extracting documents:', e);
    }

    return documents;
  }

  toggleExpand(application: LoanApplication): void {
    this.applications.forEach(app => {
      if (app !== application) {
        app.isExpanded = false;
      }
    });
    application.isExpanded = !application.isExpanded;
    this.expandedApplication = application.isExpanded ? application : null;
  }

  formatDate(dateString: string | undefined): string {
    if (!dateString) return '';
    return this.datePipe.transform(dateString, 'mediumDate') || '';
  }

  getStatusDisplay(status: string): string {
    const statusMap: Record<string, string> = {
      SUBMITTED: 'Submitted',
      UNDER_REVIEW: 'Under Review',
      APPROVED: 'Approved',
      REJECTED: 'Rejected',
      ADDITIONAL_INFO_REQUIRED: 'Info Required',
      CONTRACT_PENDING: 'Sign Contract'
    };
    return statusMap[status] || status;
  }

  viewDocument(url: string): void {
    if (!url) {
      this.snackBar.open('Document not available', 'Close', {
        duration: 3000,
        panelClass: ['error-snackbar']
      });
      return;
    }
  
    // Handle different URL cases
    let finalUrl = url;
  
    // Case 1: If URL is just a filename (no path)
    if (!url.includes('/') && !url.startsWith('http')) {
      finalUrl = `http://localhost:9090/api/loan-applications/documents/${url}`;
    }
    // Case 2: If URL starts with /uploads (relative path)
    else if (url.startsWith('/uploads/')) {
      finalUrl = `http://localhost:9090/api/loan-applications/documents/${url.split('/uploads/')[1]}`;
    }
    // Case 3: If URL is already complete (absolute URL)
    
    window.open(finalUrl, '_blank');
  }

  signContract(application: LoanApplication): void {
    if (application.contractUrl) {
      window.open(application.contractUrl, '_blank');
    } else {
      this.snackBar.open('Contract document not available yet', 'Close', {
        duration: 3000,
        panelClass: ['warning-snackbar']
      });
    }
  }

  downloadApplication(application: LoanApplication): void {
    this.snackBar.open('Download feature will be implemented soon', 'Close', {
      duration: 3000
    });
  }

  reapply(application: LoanApplication): void {
    this.router.navigate(['/loan-simulation'], {
      state: { previousApplication: application }
    });
  }

  uploadAdditionalDocuments(application: LoanApplication): void {
    this.router.navigate(['/loan-application/documents'], {
      state: { applicationId: application.id }
    });
  }

  refreshApplications(): void {
    this.loadApplications();
    this.snackBar.open('Applications refreshed', 'Close', {
      duration: 2000,
      panelClass: ['success-snackbar']
    });
  }

  getStatusProgress(application: LoanApplication): number {
    const statusProgress = {
        'SUBMITTED': 25,
        'UNDER_REVIEW': 50,
        'ADDITIONAL_INFO_REQUIRED': 50,
        'CONTRACT_PENDING': 75,
        'APPROVED': 100,
        'REJECTED': 100
    };
    return statusProgress[application.status] || 0;
}
}