import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
import { CommonModule, DatePipe } from '@angular/common';
import { LoanApplicationService } from '../../services/loan-application.service';

// Interfaces as defined in your models
interface LoanOffer {
  id?: number;
  bankName?: string;
  loanAmount?: number;         // This holds the loan amount
  interestRate?: number;
  repaymentPeriod?: number;    // This will be used instead of "term"
  monthlyPayment?: number;
  totalRepayment?: number;
}

interface PersonalInfo {
  fullName?: string;
  dob?: string;
  nationalId?: string;
  address?: string;
  // Additional personal info fields if needed
}

interface ApplicationData {
  personal?: PersonalInfo;
  loan?: LoanOffer;
  employment?: any;
  financial?: any;
  documents?: any[];
}

@Component({
  selector: 'app-submission',
  imports: [CommonModule, FormsModule, RouterModule],
  standalone: true,
  templateUrl: './submission.component.html',
  styleUrls: ['./submission.component.css'],
  providers: [DatePipe]
})
export class SubmissionComponent implements OnInit {
  submissionData: any = {
    referenceNumber: '',
    submissionDate: new Date(),
    loanDetails: null,
    applicantInfo: null
  };
  isLoading = true;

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
    const state = navigation?.extras.state as { 
      applicationData?: any, 
      applicationId?: string,
      fallback?: boolean
    };

    if (state?.applicationData) {
      this.processApplicationData(state.applicationData);
      
      if (state.applicationId && state.fallback) {
        this.saveSubmissionToBackend(state.applicationId, state.applicationData);
      }
    } else {
      this.loanAppService.getLastSubmission().subscribe({
        next: (data) => this.processApplicationData(data),
        error: (err: Error) => {
          console.error('Failed to load submission:', err);
          this.router.navigate(['/error'], {
            state: { 
              message: 'Failed to load application details',
              redirectUrl: '/user-dashboard'
            }
          });
        }
      });
    }
  }

  private saveSubmissionToBackend(appId: string, data: any): void {
    this.loanAppService.updateApplication(appId, data).subscribe({
      error: (err: Error) => {
        console.warn('Failed to save submission data:', err.message);
      }
    });
  }

  private processApplicationData(data: any): void {
    console.log('Raw data received:', data);
    this.isLoading = true;
  
    try {
      // Check if data comes directly from state
      if (data.personal || data.loan) {
        this.buildFromStateData(data as ApplicationData);
        return;
      }
  
      // Otherwise, assume it's from an API response
      if (data.data) {
        this.buildFromApiResponse(data.data);
        return;
      }
  
      // If neither, use fallback data
      this.buildFallbackData();
      
    } catch (e) {
      console.error('Data processing error:', e);
      this.buildFallbackData();
    }
  }
  
  private buildFromApiResponse(apiData: any): void {
    try {
      // Parse step data with type safety
      const stepData = apiData.stepData ? JSON.parse(apiData.stepData) as {
        step1?: PersonalInfo,
        step3?: { loanAmount?: number }
      } : {};
  
      // Handle the selected offer with proper typing
      let offer: LoanOffer = {};
      if (apiData.selectedOffer) {
        try {
          const cleanedOffer = apiData.selectedOffer
            .replace(/^"+|"+$/g, '')
            .replace(/\\"/g, '"');
          offer = JSON.parse(cleanedOffer) as LoanOffer;
        } catch (e) {
          console.warn('Offer parsing error:', e);
        }
      }
  
      // Safely extract values with null checks
      const personalInfo = stepData.step1 || {};
      // Use offer.loanAmount or fallback to step3.loanAmount if available
      const loanAmount = Number(offer.loanAmount ?? (stepData.step3 && stepData.step3.loanAmount) ?? 0);
  
      this.submissionData = {
        referenceNumber: this.generateReferenceNumber(),
        submissionDate: new Date(),
        loanDetails: {
          amount: loanAmount,
          interestRate: offer.interestRate ?? 0,
          term: offer.repaymentPeriod ?? 0     // Using "repaymentPeriod" as "term"
        },
        applicantInfo: {
          name: personalInfo.fullName ?? 'Valued Customer',
          amount: loanAmount,
          term: offer.repaymentPeriod ?? 0
        }
      };
      
      this.isLoading = false;
      console.log('Built from API data:', this.submissionData);
      
    } catch (e) {
      console.error('API processing error:', e);
      this.buildFallbackData();
    }
  }
  
  private buildFromStateData(data: ApplicationData): void {
    // Use the properties defined in LoanOffer: "loanAmount" and "repaymentPeriod"
    const loanAmount = Number(data.loan?.loanAmount ?? 0);
  
    this.submissionData = {
      referenceNumber: this.generateReferenceNumber(),
      submissionDate: new Date(),
      loanDetails: {
        amount: loanAmount,
        interestRate: data.loan?.interestRate ?? 0,
        term: data.loan?.repaymentPeriod ?? 0  // Use repaymentPeriod here
      },
      applicantInfo: {
        name: data.personal?.fullName ?? 'Valued Customer',
        amount: loanAmount,
        term: data.loan?.repaymentPeriod ?? 0  // Use repaymentPeriod here
      }
    };
    
    this.isLoading = false;
    console.log('Built from state data:', this.submissionData);
  }
  
  private buildFallbackData(): void {
    this.submissionData = {
      referenceNumber: this.generateReferenceNumber(),
      submissionDate: new Date(),
      loanDetails: {
        amount: 0,
        interestRate: 0,
        term: 0
      },
      applicantInfo: {
        name: 'Valued Customer',
        amount: 0,
        term: 0
      }
    };
    console.warn('Using fallback data');
  }
  
  private generateReferenceNumber(): string {
    const prefix = 'DGB';
    const randomNum = Math.floor(100000 + Math.random() * 900000);
    return `${prefix}-${randomNum}`;
  }
  
  goToDashboard(): void {
    this.router.navigate(['/user-dashboard']);
  }

  downloadSummary(): void {
    console.log('Downloading summary for:', this.submissionData);
  }

  get formattedDate(): string {
    return this.datePipe.transform(this.submissionData.submissionDate, 'MMM d, y') || '';
  }
}
