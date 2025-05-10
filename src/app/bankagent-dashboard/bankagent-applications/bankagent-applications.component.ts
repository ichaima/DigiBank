import { Component, OnInit, AfterViewInit } from '@angular/core';
import { LoanApplicationService } from '../../services/loan-application.service';
import { MatDialog } from '@angular/material/dialog';
import { ApplicationDetailsDialog } from '../../application-details-dialog/application-details-dialog.component';
import { RejectDialogComponent } from '../../reject-dialog/reject-dialog.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { gsap } from 'gsap';

interface Application {
  id: number;
  userName: string;
  userEmail: string;
  status: string;
  loanAmount: number;
  interestRate: number;
  monthlyPayment: number;
  repaymentPeriod: number;
  totalRepayment: number;
  bankName: string;
  submissionDate: string;
  personalInfo: any;
  employmentInfo: any;
  financialInfo: any;
  loanSimulation: any;
  selectedOffer: any;
  documents: Array<{
    type: string;
    fileUrl: string;
    originalName: string;
    uploadedAt: string;
  }>;
  riskScore: number;
  riskLevel: 'Low' | 'Medium' | 'High';
}

@Component({
  selector: 'app-bankagent-applications',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterModule, MatDialogModule, MatButtonModule, MatIconModule],
  templateUrl: './bankagent-applications.component.html',
  styleUrls: ['./bankagent-applications.component.css']
})
export class BankagentApplicationsComponent implements OnInit, AfterViewInit {
  applications: Application[] = [];
  filteredApplications: Application[] = [];
  isLoading = true;

  constructor(
    private loanApplicationService: LoanApplicationService,
    private dialog: MatDialog,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadApplications();
  }

  ngAfterViewInit(): void {
    this.initAnimations();
  }

  private initAnimations(): void {
    gsap.from('.application-card', {
      opacity: 0,
      y: 20,
      stagger: 0.1,
      duration: 0.6,
      ease: 'power2.out'
    });
  }

  loadApplications(): void {
    this.isLoading = true;
    this.loanApplicationService.getSubmittedApplications().subscribe({
      next: (data) => {
        this.applications = data.map(app => {
          const risk = this.calculateRisk(app);
          return {
            ...app,
            riskScore: risk.score,
            riskLevel: risk.level
          };
        });
        this.filteredApplications = this.applications.filter(app => app.status === 'UNDER_REVIEW');
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading applications:', err);
        this.isLoading = false;
      }
    });
  }

  calculateRisk(app: any): { score: number; level: 'Low' | 'Medium' | 'High' } {
    const monthlyIncome = app.employmentInfo?.monthlyIncome || 0;
    const monthlyPayment = app.monthlyPayment || 0;
    const monthlyExpenses = app.financialInfo?.monthlyExpenses || 0;
    const hasInsurance = app.loanSimulation?.insurance || false;
    const hasExistingLoans = app.financialInfo?.existingLoans === 'yes';
    const repaymentPeriod = app.repaymentPeriod || 0;
    const age = app.personalInfo?.dateOfBirth 
      ? Math.floor((new Date().getTime() - new Date(app.personalInfo.dateOfBirth).getTime()) / (1000 * 60 * 60 * 24 * 365.25))
      : 30;
    const documentsComplete = app.documents?.length >= 2;

    let riskScore = 0;
    const dti = monthlyIncome > 0 ? (monthlyPayment / monthlyIncome) * 100 : 0;
    if (dti > 40) riskScore += 40;
    else if (dti > 20) riskScore += 20;
    if (!hasInsurance) riskScore += 15;
    if (hasExistingLoans) riskScore += 20;
    if (repaymentPeriod > (65 - age) * 12 * 0.3) riskScore += 15;
    if (!documentsComplete) riskScore += 10;

    const level = riskScore > 70 ? 'High' : riskScore > 40 ? 'Medium' : 'Low';
    return { score: Math.min(riskScore, 100), level };
  }

    getRiskColor(riskLevel: string): string {
    switch (riskLevel) {
      case 'Low': return 'bg-green-100 text-green-800';
      case 'Medium': return 'bg-yellow-100 text-yellow-800';
      case 'High': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  }

  getRiskBarColor(riskScore: number): string {
    if (riskScore < 40) return 'bg-green-500';
    if (riskScore < 70) return 'bg-yellow-500';
    return 'bg-red-500';
  }

  getRiskLabel(riskScore: number): string {
    if (riskScore < 40) return 'Low Risk';
    if (riskScore < 70) return 'Medium Risk';
    return 'High Risk';
  }

  openDetails(application: Application): void {
    this.dialog.open(ApplicationDetailsDialog, {
      width: '1200px',
      maxWidth: '95vw',
      data: application,
      panelClass: 'custom-dialog'
    }).afterClosed().subscribe(result => {
      if (result?.action === 'approve') {
        this.approveApplication(application.id);
      } else if (result?.action === 'reject') {
        this.openRejectDialog(application.id);
      }
    });
  }

  approveApplication(applicationId: number): void {
    this.loanApplicationService.approveApplication(applicationId).subscribe({
      next: () => {
        this.loadApplications();
      },
      error: (err) => {
        console.error('Error approving application:', err);
      }
    });
  }

  openRejectDialog(applicationId: number): void {
    const dialogRef = this.dialog.open(RejectDialogComponent, {
      width: '600px',
      data: { applicationId },
      panelClass: 'custom-dialog'
    });

    dialogRef.afterClosed().subscribe(reason => {
      if (reason) {
        this.loanApplicationService.rejectApplication(applicationId, reason).subscribe({
          next: () => {
            this.loadApplications();
          },
          error: (err) => {
            console.error('Error rejecting application:', err);
          }
        });
      }
    });
  }

  goToHome(): void {
    this.router.navigate(['/']);
  }
}