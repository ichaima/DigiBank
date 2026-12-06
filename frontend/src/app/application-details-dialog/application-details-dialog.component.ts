import { Component, Inject, AfterViewInit, ElementRef, ViewChild, OnDestroy } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { LoanApplicationService } from '../services/loan-application.service';
import { gsap } from 'gsap';

interface Document {
  type: string;
  fileUrl: string;
  originalName: string;
  uploadedAt?: string;
  isVerified?: boolean;
  safeUrl?: SafeUrl;
  loadError?: boolean;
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
  status: 'APPROVED' | 'SIGNED' | 'REJECTED' | 'UNDER_REVIEW';
  contractDocumentUrl?: string;
  rejectionReason?: string;
  documents: Document[];
  personalInfo: any;
  employmentInfo: any;
  financialInfo: any;
  signedContractInfo: any;
  loanSimulation: any;
  selectedOffer: any;
  riskScore: number;
  riskLevel: 'Low' | 'Medium' | 'High';
}

declare const Chart: any;

@Component({
  selector: 'app-application-details-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule, MatTabsModule],
  templateUrl: './application-details-dialog.component.html',
  styleUrls: ['./application-details-dialog.component.css']
})
export class ApplicationDetailsDialog implements AfterViewInit, OnDestroy {
  @ViewChild('pieChart') pieChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('barChart') barChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('lineChart') lineChartRef!: ElementRef<HTMLCanvasElement>;
  riskScore: number = 0;
  riskLevel: 'Low' | 'Medium' | 'High' = 'Low';
  riskDescription: string = '';
  decisionRecommendation: string = '';
  dti: number = 0;
  repaymentFeasibility: number = 0;
  verificationScore: number = 0;
  isDarkMode: boolean = false;
  pieChartData = {
    labels: ['Monthly Repayment', 'Monthly Expenses', 'Remaining Income'],
    datasets: [{ data: [0, 0, 0], backgroundColor: ['#D97706', '#EF4444', '#10B981'] }]
  };
  barChartData = {
    labels: ['DTI', 'No Insurance', 'Existing Loans', 'Repayment Period', 'Docs Incomplete'],
    datasets: [{ data: [0, 0, 0, 0, 0], backgroundColor: '#1E3A8A', label: 'Risk Factors' }]
  };
  lineChartData = {
    labels: [] as string[],
    datasets: [{
      label: 'Remaining Balance',
      data: [] as number[],
      borderColor: '#D97706',
      fill: false
    }]
  };

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: LoanApplication | null,
    private dialogRef: MatDialogRef<ApplicationDetailsDialog>,
    private sanitizer: DomSanitizer,
    private loanApplicationService: LoanApplicationService
  ) {
    if (data) {
      this.calculateRiskAndCharts(data);
      this.loadDocumentPreviews(data);
    }
  }

  ngAfterViewInit(): void {
    this.initAnimations();
    if (this.data) {
      new Chart(this.pieChartRef.nativeElement, {
        type: 'pie',
        data: this.pieChartData,
        options: {
          responsive: true,
          plugins: {
            legend: { position: 'top', labels: { color: this.isDarkMode ? '#E5E7EB' : '#1E3A8A' } },
            tooltip: {
              callbacks: {
                label: function(context: any) {
                  return `${context.label}: $${context.parsed.toFixed(2)}`;
                }
              }
            }
          },
          animation: { animateScale: true, animateRotate: true }
        }
      });
      new Chart(this.barChartRef.nativeElement, {
        type: 'bar',
        data: this.barChartData,
        options: {
          responsive: true,
          plugins: {
            legend: { position: 'top', labels: { color: this.isDarkMode ? '#E5E7EB' : '#1E3A8A' } },
            tooltip: {
              callbacks: {
                label: function(context: any) {
                  return `${context.dataset.label}: ${context.parsed.y}`;
                }
              }
            }
          },
          scales: {
            y: {
              title: { display: true, text: 'Risk Score', color: this.isDarkMode ? '#E5E7EB' : '#1E3A8A' },
              ticks: { color: this.isDarkMode ? '#E5E7EB' : '#1E3A8A' }
            },
            x: {
              title: { display: true, text: 'Factors', color: this.isDarkMode ? '#E5E7EB' : '#1E3A8A' },
              ticks: { color: this.isDarkMode ? '#E5E7EB' : '#1E3A8A' }
            }
          }
        }
      });
      new Chart(this.lineChartRef.nativeElement, {
        type: 'line',
        data: this.lineChartData,
        options: {
          responsive: true,
          plugins: {
            legend: { position: 'top', labels: { color: this.isDarkMode ? '#E5E7EB' : '#1E3A8A' } },
            tooltip: {
              callbacks: {
                label: function(context: any) {
                  return `Balance: $${context.parsed.y.toFixed(2)}`;
                }
              }
            }
          },
          scales: {
            y: {
              title: { display: true, text: 'Remaining Balance ($)', color: this.isDarkMode ? '#E5E7EB' : '#1E3A8A' },
              ticks: {
                color: this.isDarkMode ? '#E5E7EB' : '#1E3A8A',
                callback: function(value: number) {
                  return `$${value.toLocaleString()}`;
                }
              },
              min: 0
            },
            x: {
              title: { display: true, text: 'Time', color: this.isDarkMode ? '#E5E7EB' : '#1E3A8A' },
              ticks: { color: this.isDarkMode ? '#E5E7EB' : '#1E3A8A' }
            }
          }
        }
      });
    }
  }

  private initAnimations(): void {
    const cards = document.querySelectorAll('.doc-card');
    if (cards.length > 0) {
      gsap.from(cards, {
        opacity: 0,
        y: 30,
        stagger: 0.2,
        duration: 0.6,
        ease: 'power3.out'
      });
    }
    const metrics = document.querySelectorAll('.animate-countup');
    if (metrics.length > 0) {
      gsap.from(metrics, {
        textContent: 0,
        duration: 1,
        ease: 'power1.out',
        snap: { textContent: 1 },
        stagger: 0.2
      });
    }
  }

  ngOnDestroy(): void {
    if (this.data?.documents) {
      this.data.documents.forEach(doc => {
        if (doc.safeUrl) {
          const url = doc.safeUrl as string;
          window.URL.revokeObjectURL(url);
          doc.safeUrl = undefined;
        }
      });
    }
  }

  toggleDarkMode(): void {
    this.isDarkMode = !this.isDarkMode;
    this.ngAfterViewInit();
  }

  calculateRiskAndCharts(data: LoanApplication): void {
    const monthlyIncome = data.employmentInfo?.monthlyIncome || 0;
    const loanMonthlyPayment = data.monthlyPayment || 0;
    const monthlyExpenses = data.financialInfo?.monthlyExpenses || 0;
    const hasInsurance = data.loanSimulation?.insurance || false;
    const hasExistingLoans = data.financialInfo?.existingLoans === 'yes';
    const repaymentPeriod = data.repaymentPeriod || 0;
    const age = data.personalInfo?.dateOfBirth 
      ? Math.floor((new Date().getTime() - new Date(data.personalInfo.dateOfBirth).getTime()) / (1000 * 60 * 60 * 24 * 365.25))
      : 30;
    const documentsComplete = data.documents?.length >= 2;
    const verifiedDocs = data.documents?.filter(doc => doc.isVerified).length || 0;

    // Risk Calculation
    let riskScore = 0;
    this.dti = monthlyIncome > 0 ? (loanMonthlyPayment / monthlyIncome) * 100 : 0;
    if (this.dti > 40) riskScore += 40;
    else if (this.dti > 20) riskScore += 20;
    if (!hasInsurance) riskScore += 15;
    if (hasExistingLoans) riskScore += 20;
    if (repaymentPeriod > (65 - age) * 12 * 0.3) riskScore += 15;
    if (!documentsComplete) riskScore += 10;
    this.riskScore = Math.min(riskScore, 100);
    this.riskLevel = this.riskScore > 70 ? 'High' : this.riskScore > 40 ? 'Medium' : 'Low';

    // Risk Description
    this.riskDescription = this.riskLevel === 'High' 
      ? 'High risk due to elevated DTI, long repayment period, or incomplete documentation.'
      : this.riskLevel === 'Medium' 
      ? 'Moderate risk; review DTI and documentation carefully.'
      : 'Low risk; likely safe to approve with verified documents.';

    // Decision Recommendation
    this.decisionRecommendation = this.riskLevel === 'High' 
      ? 'Rejection Likely' 
      : this.riskLevel === 'Medium' 
      ? 'Review Carefully' 
      : 'Approval Recommended';

    // Repayment Feasibility
    const incomeAfterExpenses = monthlyIncome - monthlyExpenses;
    this.repaymentFeasibility = incomeAfterExpenses > 0 
      ? Math.min((incomeAfterExpenses / loanMonthlyPayment) * 100, 100) 
      : 0;

    // Verification Score
    this.verificationScore = data.documents?.length > 0 
      ? (verifiedDocs / data.documents.length) * 100 
      : 0;

    // Pie Chart Data
    const remainingIncome = Math.max(monthlyIncome - loanMonthlyPayment - monthlyExpenses, 0);
    this.pieChartData.datasets[0].data = [loanMonthlyPayment, monthlyExpenses, remainingIncome];

    // Bar Chart Data
    this.barChartData.datasets[0].data = [
      this.dti > 40 ? 40 : this.dti > 20 ? 20 : 0,
      hasInsurance ? 0 : 15,
      hasExistingLoans ? 20 : 0,
      repaymentPeriod > (65 - age) * 12 * 0.3 ? 15 : 0,
      documentsComplete ? 0 : 10
    ];

    // Line Chart Data (Repayment Timeline)
    const balance = data.loanAmount || 0;
    const monthlyRate = (data.interestRate || 0) / 100 / 12;
    const months = data.repaymentPeriod || 0;
    let paymentPerMonth = data.monthlyPayment || 0;
    const balances = [];
    const labels = [];

    // Validate inputs
    if (balance <= 0 || months <= 0 || monthlyRate < 0) {
      console.warn('Invalid loan data: loanAmount, repaymentPeriod, or interestRate is invalid. Displaying empty chart.');
      this.lineChartData.labels = ['Start'];
      this.lineChartData.datasets[0].data = [0];
      data.documents = data.documents?.map(doc => ({ ...doc, isVerified: doc.isVerified ?? false, loadError: false })) || [];
      return;
    }

    // Calculate and validate monthly payment
    const calculateMonthlyPayment = (principal: number, annualRate: number, months: number): number => {
      const monthlyRate = annualRate / 100 / 12;
      if (monthlyRate === 0) return principal / months; // Handle 0% interest
      return principal * (monthlyRate * Math.pow(1 + monthlyRate, months)) / (Math.pow(1 + monthlyRate, months) - 1);
    };
    const expectedPayment = calculateMonthlyPayment(balance, data.interestRate || 0, months);
    if (Math.abs(expectedPayment - paymentPerMonth) > 0.01 && paymentPerMonth !== 0) {
      console.warn(`Monthly payment discrepancy. Expected: ${expectedPayment.toFixed(2)}, Got: ${paymentPerMonth.toFixed(2)}. Using expected value.`);
      paymentPerMonth = expectedPayment;
    }

    // Calculate balances with proper amortization
    let remainingBalance = balance;
    const maxDataPoints = 10; // Limit points for readability
    const step = Math.max(1, Math.floor(months / maxDataPoints)); // Sample every ~step months
    for (let month = 0; month <= months; month++) {
      if (month % step === 0 || month === months) {
        balances.push(remainingBalance);
        labels.push(month === 0 ? 'Start' : `Year ${(month / 12).toFixed(1)}`);
      }
      const interest = remainingBalance * monthlyRate;
      const principal = Math.min(paymentPerMonth - interest, remainingBalance); // Prevent overpayment
      remainingBalance = remainingBalance - principal;
      if (remainingBalance < 0) remainingBalance = 0;
    }
    this.lineChartData.labels = labels;
    this.lineChartData.datasets[0].data = balances;

    data.documents = data.documents?.map(doc => ({ ...doc, isVerified: doc.isVerified ?? false, loadError: false })) || [];
  }

  loadDocumentPreviews(data: LoanApplication): void {
    if (data.documents) {
      data.documents.forEach(doc => {
        let filename = doc.fileUrl;
        if (filename.includes('/api/loan-applications/documents/')) {
          filename = filename.split('/api/loan-applications/documents/').pop() || filename;
        }
        if (filename.startsWith('/uploads/')) {
          filename = filename.replace('/uploads/', '');
        }
        this.loanApplicationService.getDocument(filename).subscribe({
          next: (blob: Blob) => {
            const url = window.URL.createObjectURL(blob);
            if (blob.type.includes('image/') || blob.type.includes('pdf')) {
              doc.safeUrl = this.sanitizer.bypassSecurityTrustUrl(url);
            } else {
              doc.loadError = true;
            }
          },
          error: (err: any) => {
            console.error('Error loading document preview:', err);
            doc.loadError = true;
          }
        });
      });
    }
  }

  markDocumentVerified(doc: Document): void {
    doc.isVerified = true;
    if (this.data) {
      this.calculateRiskAndCharts(this.data);
      this.ngAfterViewInit();
    }
  }

  viewDocument(doc: Document): void {
    let filename = doc.fileUrl;
    if (filename.includes('/api/loan-applications/documents/')) {
      filename = filename.split('/api/loan-applications/documents/').pop() || filename;
    }
    if (filename.startsWith('/uploads/')) {
      filename = filename.replace('/uploads/', '');
    }
    this.loanApplicationService.getDocument(filename).subscribe({
      next: (blob: Blob) => {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
        setTimeout(() => window.URL.revokeObjectURL(url), 10000);
      },
      error: (err: any) => {
        console.error('Error viewing document:', err);
        alert('Failed to load document. Please try again.');
      }
    });
  }

  get formattedDOB(): string {
    return this.data?.personalInfo?.dateOfBirth
      ? new Date(this.data.personalInfo.dateOfBirth).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
      : 'Not provided';
  }

  get formattedIncome(): string {
    return this.data?.employmentInfo?.monthlyIncome
      ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(this.data.employmentInfo.monthlyIncome)
      : 'Not provided';
  }

  get formattedExpenses(): string {
    return this.data?.financialInfo?.monthlyExpenses
      ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(this.data.financialInfo.monthlyExpenses)
      : 'Not provided';
  }

  getPurposeDisplayName(purposeKey: string): string {
    const purposeMap: Record<string, string> = {
      debt_consolidation: 'Debt Consolidation',
      home_improvement: 'Home Improvement',
      medical: 'Medical Expenses',
      education: 'Education',
      car_financing: 'Car Financing',
      other: 'Other Purpose'
    };
    return purposeMap[purposeKey] || purposeKey;
  }

  closeDialog(result?: { action: 'approve' | 'reject' }): void {
    this.dialogRef.close(result);
  }
}