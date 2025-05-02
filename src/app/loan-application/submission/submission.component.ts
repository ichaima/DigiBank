import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
import { CommonModule, DatePipe } from '@angular/common';
import { LoanApplicationService } from '../../services/loan-application.service';

interface LoanOffer {
  bankName: string;
  loanAmount: number;
  interestRate: number;
  repaymentPeriod: number;
  monthlyPayment: number;
  totalRepayment: number;
}

interface PersonalInfo {
  fullName: string;
  dateOfBirth: string;
  nationalId: string;
  address: string;
  idCardUrl?: string;
}

interface FinancialInfo {
  monthlyIncome: number;
  monthlyExpenses: number;
  bankAccount: string;
  primaryBank: string;
}

interface EmploymentInfo {
  jobTitle: string;
  companyName: string;
  yearsInJob: string;
  payslipUrl?: string;
}

interface ApplicationData {
  personal: PersonalInfo;
  loan: LoanOffer;
  employment: EmploymentInfo;
  financial: FinancialInfo;
  documents: any[];
  submissionDate?: string;
  applicationId?: number;
}

interface ApiResponse {
  status: string;
  data: {
    applicationData: ApplicationData;
    applicationId: number;
  };
}

@Component({
  selector: 'app-submission',
  imports: [CommonModule, FormsModule, RouterModule],
  standalone: true,
  templateUrl: './submission.component.html',
  styleUrls: ['./submission.component.css'],
  providers: [DatePipe],
})
export class SubmissionComponent implements OnInit {
  submissionData = {
    referenceNumber: '',
    submissionDate: new Date(),
    loanDetails: {
      amount: 0,
      interestRate: 0,
      term: 0,
      monthlyPayment: 0,
      totalRepayment: 0,
      bankName: ''
    },
    applicantInfo: {
      name: '',
      dob: '',
      address: '',
      nationalId: '',
      employment: {
        jobTitle: '',
        company: '',
        experience: ''
      }
    },
    processingTime: '48-72 hours'
  };
  
  isLoading = true;
  showSuccess = false;

  constructor(
    private router: Router,
    private loanAppService: LoanApplicationService,
    private datePipe: DatePipe
  ) {}

  ngOnInit(): void {
    this.loadSubmissionData();
  }

  private loadSubmissionData(): void {
    const navigation = this.router.getCurrentNavigation();
    const state = navigation?.extras.state as { applicationData?: ApplicationData };

    if (state?.applicationData) {
      this.processApplicationData(state.applicationData);
    } else {
      this.loanAppService.getLastSubmission().subscribe({
        next: (response: ApiResponse) => {
          if (response.status === 'success' && response.data?.applicationData) {
            this.processApplicationData(response.data.applicationData);
          } else {
            this.buildFallbackData();
          }
        },
        error: (err: Error) => {
          console.error('Failed to load submission:', err);
          this.buildFallbackData();
        }
      });
    }
  }

  private processApplicationData(data: ApplicationData): void {
    console.log('Processing application data:', data);
    this.isLoading = true;

    try {
      // Build from the complete application data
      this.submissionData = {
        referenceNumber: this.generateReferenceNumber(),
        submissionDate: data.submissionDate ? new Date(data.submissionDate) : new Date(),
        loanDetails: {
          amount: data.loan?.loanAmount || 0,
          interestRate: data.loan?.interestRate || 0,
          term: data.loan?.repaymentPeriod || 0,
          monthlyPayment: data.loan?.monthlyPayment || 0,
          totalRepayment: data.loan?.totalRepayment || 0,
          bankName: data.loan?.bankName || ''
        },
        applicantInfo: {
          name: data.personal?.fullName || 'Valued Customer',
          dob: data.personal?.dateOfBirth || '',
          address: data.personal?.address || '',
          nationalId: data.personal?.nationalId || '',
          employment: {
            jobTitle: data.employment?.jobTitle || '',
            company: data.employment?.companyName || '',
            experience: data.employment?.yearsInJob || ''
          }
        },
        processingTime: '48-72 hours'
      };

      this.isLoading = false;
      this.showSuccess = true;
      console.log('Submission data prepared:', this.submissionData);
    } catch (e) {
      console.error('Data processing error:', e);
      this.buildFallbackData();
    }
  }

  private buildFallbackData(): void {
    this.submissionData = {
      referenceNumber: this.generateReferenceNumber(),
      submissionDate: new Date(),
      loanDetails: {
        amount: 0,
        interestRate: 0,
        term: 0,
        monthlyPayment: 0,
        totalRepayment: 0,
        bankName: ''
      },
      applicantInfo: {
        name: 'Valued Customer',
        dob: '',
        address: '',
        nationalId: '',
        employment: {
          jobTitle: '',
          company: '',
          experience: ''
        }
      },
      processingTime: '48-72 hours'
    };
    this.isLoading = false;
    this.showSuccess = true; // Still show UI even with fallback data
  }

  private generateReferenceNumber(): string {
    const prefix = 'DGB';
    const randomNum = Math.floor(100000 + Math.random() * 900000);
    return `${prefix}-${randomNum}`;
  }

  get formattedDate(): string {
    return this.datePipe.transform(this.submissionData.submissionDate, 'MMM d, y') || '';
  }

  get formattedDob(): string {
    return this.datePipe.transform(this.submissionData.applicantInfo.dob, 'MMM d, y') || '';
  }

  goToDashboard(): void {
    this.router.navigate(['/user-dashboard']);
  }
}