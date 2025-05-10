import { Component, OnInit, OnDestroy } from '@angular/core';
import { LoanApplicationService } from '../../services/loan-application.service';
import { AuthService } from '../../services/auth.service';
import { Router, RouterModule } from '@angular/router';
import { animate, state, style, transition, trigger } from '@angular/animations';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PdfViewerModule } from 'ng2-pdf-viewer';
import { Subscription, Observable } from 'rxjs';

interface Document {
  type: string;
  fileName?: string;
  fileUrl: string;
  uploadedAt?: string;
  originalName?: string;
}

interface LoanApplication {
  id?: number;
  applicationId?: number;
  status: 'REJECTED' | 'SIGNED';
  submissionDate: string;
  loanAmount: number;
  interestRate: number;
  monthlyPayment: number;
  repaymentPeriod: number;
  totalRepayment: number;
  bankName: string;
  fullName?: string;
  documents?: Document[];
  processedAt?: string;
  rejectionReason?: string;
  contractDocumentUrl?: string;
  isExpanded?: boolean;
}

@Component({
  selector: 'app-customer-archive',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, PdfViewerModule],
  templateUrl: './customer-archive.component.html',
  styleUrls: ['./customer-archive.component.css'],
  providers: [DatePipe],
  animations: [
    trigger('detailExpand', [
      state('collapsed', style({ height: '0px', minHeight: '0', opacity: 0 })),
      state('expanded', style({ height: '*', opacity: 1 })),
      transition('expanded <=> collapsed', animate('300ms cubic-bezier(0.4, 0.0, 0.2, 1)')),
    ]),
    trigger('fadeIn', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(10px)' }),
        animate('500ms ease-out', style({ opacity: 1, transform: 'translateY(0)' })),
      ]),
    ]),
  ],
})
export class CustomerArchiveComponent implements OnInit, OnDestroy {
  applications: LoanApplication[] = [];
  isLoading = true;
  expandedApplication: LoanApplication | null = null;
  private userSub: Subscription | null = null;

  statusIcons: { [key in LoanApplication['status']]: string } = {
    REJECTED: 'fas fa-times-circle text-red-500',
    SIGNED: 'fas fa-file-signature text-indigo-500',
  };

  statusColors: { [key in LoanApplication['status']]: string } = {
    REJECTED: 'bg-red-100 text-red-800',
    SIGNED: 'bg-indigo-100 text-indigo-800',
  };

  constructor(
    private loanAppService: LoanApplicationService,
    private authService: AuthService,
    private router: Router,
    private snackBar: MatSnackBar,
    private datePipe: DatePipe
  ) {
    this.loanAppService = loanAppService as LoanApplicationService & {
      getDocument: (filename: string) => Observable<Blob>;
    };
  }

  ngOnInit(): void {
    this.userSub = this.authService.currentUser.subscribe(user => {
      if (user && this.authService.isAuthenticated()) {
        this.loadArchivedApplications();
      }
    });
  }

  ngOnDestroy(): void {
    if (this.userSub) {
      this.userSub.unsubscribe();
    }
  }

  loadArchivedApplications(): void {
    this.isLoading = true;
    this.loanAppService.getCustomerArchivedApplications().subscribe({
      next: (response: any) => {
        if (response.data && Array.isArray(response.data)) {
          this.applications = response.data
            .map((appData: any) => ({
              id: appData.applicationId || appData.id,
              status: appData.status,
              submissionDate: appData.submissionDate,
              loanAmount: appData.loanAmount,
              interestRate: appData.interestRate,
              monthlyPayment: appData.monthlyPayment,
              repaymentPeriod: appData.repaymentPeriod,
              totalRepayment: appData.totalRepayment,
              bankName: appData.bankName,
              fullName: appData.fullName,
              documents: this.extractDocuments(appData),
              processedAt: appData.processedAt || appData.submissionDate,
              rejectionReason: appData.rejectionReason || '',
              contractDocumentUrl: appData.contractDocumentUrl,
              isExpanded: false,
            }))
            .sort((a: LoanApplication, b: LoanApplication) =>
              new Date(b.submissionDate).getTime() - new Date(a.submissionDate).getTime()
            );
          console.log('Loaded archived applications:', this.applications);
        } else {
          console.warn('No archived applications found in response:', response);
          this.applications = [];
        }
        this.isLoading = false;
      },
      error: (err: Error) => {
        console.error('Failed to load archived applications:', err);
        this.snackBar.open('Failed to load archived applications. Please try again.', 'Close', {
          duration: 5000,
          panelClass: ['error-snackbar'],
        });
        this.isLoading = false;
      },
    });
  }

  private extractDocuments(appData: any): Document[] {
    const documents: Document[] = [];
    if (!appData.stepData) {
      if (appData.contractDocumentUrl) {
        documents.push({
          type: 'Contract',
          fileName: 'Loan Contract',
          fileUrl: appData.contractDocumentUrl,
          uploadedAt: appData.processedAt,
        });
      }
      return documents;
    }
    try {
      const docTypes = [
        { key: 'idCardMetadata', name: 'ID Document' },
        { key: 'payslipMetadata', name: 'Payslip' },
        { key: 'bankStatementMetadata', name: 'Bank Statement' },
        { key: 'signedContractMetadata', name: 'Signed Contract' },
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
              uploadedAt: metadata.uploadedAt || metadata.uploadDate,
            });
          }
        }
      });
      if (appData.contractDocumentUrl) {
        documents.push({
          type: 'Contract',
          fileName: 'Loan Contract',
          fileUrl: appData.contractDocumentUrl,
          uploadedAt: appData.processedAt,
        });
      }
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
    if (!dateString) return 'Not provided';
    return this.datePipe.transform(dateString, 'mediumDate') || 'Not provided';
  }

  formatTimestamp(dateString: string | undefined): string {
    if (!dateString) return 'Not provided';
    return this.datePipe.transform(dateString, 'MMM d, yyyy, h:mm a') || 'Not provided';
  }

  getStatusDisplay(status: LoanApplication['status']): string {
    const statusMap: Record<LoanApplication['status'], string> = {
      REJECTED: 'Rejected',
      SIGNED: 'Signed',
    };
    return statusMap[status] || status;
  }

  viewDocument(url: string): void {
    if (!url) {
      this.snackBar.open('Document not available', 'Close', {
        duration: 3000,
        panelClass: ['error-snackbar'],
      });
      return;
    }
    let finalUrl = url;
    if (!url.includes('/') && !url.startsWith('http')) {
      finalUrl = `http://localhost:9090/api/loan-applications/documents/${url}`;
    } else if (url.startsWith('/uploads/')) {
      finalUrl = `http://localhost:9090/api/loan-applications/documents/${url.split('/uploads/')[1]}`;
    }
    this.loanAppService.getDocument(finalUrl.split('/documents/')[1]).subscribe({
      next: (blob: Blob) => {
        const blobUrl = window.URL.createObjectURL(blob);
        window.open(blobUrl, '_blank');
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10000);
      },
      error: (err: any) => {
        console.error('Error viewing document:', err);
        this.snackBar.open('Failed to load document. Please try again.', 'Close', {
          duration: 3000,
          panelClass: ['error-snackbar'],
        });
      },
    });
  }

  reapply(application: LoanApplication): void {
    this.router.navigate(['/loan-simulation'], {
      state: { previousApplication: application },
    });
  }

  formatCurrency(amount: number | undefined): string {
    return amount != null
      ? new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
          minimumFractionDigits: 2,
        }).format(amount)
      : 'Not provided';
  }
}