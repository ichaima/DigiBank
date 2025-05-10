import { Component, OnInit } from '@angular/core';
import { LoanApplicationService } from '../../services/loan-application.service';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ApplicationDetailsDialog } from '../../application-details-dialog/application-details-dialog.component';
import { DatePipe } from '@angular/common';
import { animate, state, style, transition, trigger } from '@angular/animations';

interface Document {
  type: string;
  fileUrl: string;
  originalName: string;
}

interface LoanApplication {
  applicationId: number;
  userName: string;
  userEmail: string;
  loanAmount: number;
  interestRate: number;
  monthlyPayment: number;
  repaymentPeriod: number;
  totalRepayment: number;
  bankName: string;
  submissionDate: string;
  status: 'APPROVED' | 'SIGNED' | 'REJECTED';
  contractDocumentUrl?: string;
  rejectionReason?: string;
  documents: Document[];
  personalInfo: any;
  employmentInfo: any;
  financialInfo: any;
  signedContractInfo: any;
  loanSimulation: any;
  selectedOffer: any;
  isExpanded?: boolean;
}

@Component({
  selector: 'app-archive',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './archive.component.html',
  styleUrls: ['./archive.component.css'],
  providers: [DatePipe],
  animations: [
    trigger('detailExpand', [
      state('collapsed', style({height: '0px', minHeight: '0', opacity: 0})),
      state('expanded', style({height: '*', opacity: 1})),
      transition('expanded <=> collapsed', animate('300ms cubic-bezier(0.4, 0.0, 0.2, 1)')),
    ])
  ]
})
export class ArchiveComponent implements OnInit {
  applications: LoanApplication[] = [];
  isLoading = true;
  expandedApplication: LoanApplication | null = null;

  statusIcons: { [key in LoanApplication['status']]: string } = {
    APPROVED: 'fas fa-check-circle text-green-500',
    SIGNED: 'fas fa-file-signature text-indigo-500',
    REJECTED: 'fas fa-times-circle text-red-500'
  };

  statusColors: { [key in LoanApplication['status']]: string } = {
    APPROVED: 'bg-green-100 text-green-800',
    SIGNED: 'bg-indigo-100 text-indigo-800',
    REJECTED: 'bg-red-100 text-red-800'
  };

  constructor(
    private loanApplicationService: LoanApplicationService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private datePipe: DatePipe
  ) {}

  ngOnInit(): void {
    this.loadArchivedApplications();
  }

  loadArchivedApplications(): void {
    this.isLoading = true;
    this.loanApplicationService.getArchivedApplications().subscribe({
      next: (response: any) => {
        if (response.data && Array.isArray(response.data)) {
          this.applications = response.data.map((app: any) => ({
            applicationId: app.applicationId,
            userName: app.userName || 'Unknown',
            userEmail: app.userEmail || '',
            loanAmount: app.loanAmount,
            interestRate: app.interestRate,
            monthlyPayment: app.monthlyPayment,
            repaymentPeriod: app.repaymentPeriod,
            totalRepayment: app.totalRepayment,
            bankName: app.bankName,
            submissionDate: app.submissionDate,
            status: app.status as 'APPROVED' | 'SIGNED' | 'REJECTED',
            contractDocumentUrl: app.contractDocumentUrl,
            rejectionReason: app.rejectionReason || '',
            documents: app.documents || [],
            personalInfo: app.personalInfo || {},
            employmentInfo: app.employmentInfo || {},
            financialInfo: app.financialInfo || {},
            signedContractInfo: app.signedContractInfo || {},
            loanSimulation: app.loanSimulation || {},
            selectedOffer: app.selectedOffer || {},
            isExpanded: false
          })).sort((a: LoanApplication, b: LoanApplication) => 
            new Date(b.submissionDate).getTime() - new Date(a.submissionDate).getTime()
          );
          console.log('Archived applications loaded:', this.applications);
        } else {
          console.warn('No archived applications found:', response);
          this.applications = [];
        }
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading archived applications:', error);
        this.snackBar.open('Failed to load archived applications', 'Close', {
          duration: 3000,
          panelClass: ['error-snackbar']
        });
        this.isLoading = false;
      }
    });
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

  getStatusDisplay(status: LoanApplication['status']): string {
    const statusMap: Record<LoanApplication['status'], string> = {
      APPROVED: 'Approved',
      SIGNED: 'Signed',
      REJECTED: 'Rejected'
    };
    return statusMap[status] || status;
  }

  openDetails(app: LoanApplication): void {
    if (!app || !app.applicationId) {
      console.error('Invalid application data:', app);
      this.snackBar.open('Unable to open details: Invalid application data', 'Close', {
        duration: 3000,
        panelClass: ['error-snackbar']
      });
      return;
    }
    this.dialog.open(ApplicationDetailsDialog, {
      width: '600px',
      data: app
    });
  }
}