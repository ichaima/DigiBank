import { Routes } from '@angular/router';
import { AuthGuard } from './auth/auth.guard';
import { HomeComponent } from './home/home.component'; 
import { LoanSimulationComponent } from './loan-simulation/loan-simulation.component'; 
import { OffersComponent } from './offers/offers.component'; 
import { LoginComponent } from './auth/login/login.component';
import { SignupComponent } from './auth/signup/signup.component';
import { ForgotPasswordComponent } from './auth/forgot-password/forgot-password.component';
import { VerificationCodeComponent } from './auth/verification-code/verification-code.component';
import { ResetPasswordComponent } from './auth/reset-password/reset-password.component';
import { PersonalInfoComponent } from './loan-application/personal-info/personal-info.component';
import { EmploymentInfoComponent } from './loan-application/employment-info/employment-info.component';
import { FinancialInfoComponent } from './loan-application/financial-info/financial-info.component';
import { SummaryComponent } from './loan-application/summary/summary.component';
import { SubmissionComponent } from './loan-application/submission/submission.component';
import { ApplicationsComponent } from './user-dashboard/applications/applications.component';
import { DraftsComponent } from './user-dashboard/drafts/drafts.component';
import { SettingsComponent } from './user-dashboard/settings/settings.component';
import { SupportComponent } from './user-dashboard/support/support.component';
import { ArchiveComponent } from './bankagent-dashboard/archive/archive.component';
import { BankagentDashboardComponent } from './bankagent-dashboard/bankagent-dashboard.component';
import { BankagentApplicationsComponent } from './bankagent-dashboard/bankagent-applications/bankagent-applications.component';
import { AdminOverviewComponent } from './admin-overview/admin-overview.component';
import { AdminReportsComponent } from './admin-reports/admin-reports.component';
import { AuthService } from './services/auth.service';
import { ApplicationDetailsDialog } from './application-details-dialog/application-details-dialog.component';
import { RejectDialogComponent } from './reject-dialog/reject-dialog.component';
import { CustomerArchiveComponent } from './user-dashboard/customer-archive/customer-archive.component';
import { AdminStatsComponent } from './admin-stats/admin-stats.component';





export const routes: Routes = [
  { path: '', component: HomeComponent }, 
  { path: 'Home', component: HomeComponent }, 
  { path: 'loan-simulation', component: LoanSimulationComponent }, 
  { path: 'offers', component: OffersComponent }, 
  { path: 'login', component: LoginComponent },
  { path: 'signup', component: SignupComponent },
  { path: 'forgot-password', component: ForgotPasswordComponent },
  { path: 'verification-code', component: VerificationCodeComponent }, 
  { path: 'reset-password', component: ResetPasswordComponent },
  { path: 'loan-application/personal-info', component: PersonalInfoComponent },
  { path: 'loan-application/employment-info', component: EmploymentInfoComponent },
  { path: 'loan-application/financial-info', component: FinancialInfoComponent },
  { path: 'loan-application/summary', component: SummaryComponent },
  { path: 'loan-application/submission', component: SubmissionComponent },
  { path: 'admin-overview', component: AdminOverviewComponent},
  { path: 'admin-reports', component: AdminReportsComponent},
  { path: 'user-dashboard/drafts', component: DraftsComponent },
  { path: 'user-dashboard/applications', component: ApplicationsComponent }, // Applications route
  { path: 'user-dashboard/settings', component: SettingsComponent }, // Settings route
  { path: 'bankagent-dashboard/bankagent-applications', component: BankagentApplicationsComponent }, 
  { path: 'bankagent-dashboard/archive', component: ArchiveComponent },
  { path: 'application-details-dialog',component: ApplicationDetailsDialog},
  { path: 'reject-dialog', component:RejectDialogComponent},
  { path: 'admin-stats', component: AdminStatsComponent },
  { path: 'user-dashboard/customer-archive', component:CustomerArchiveComponent}





  

];