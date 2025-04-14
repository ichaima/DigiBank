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
import { UserDashboardComponent } from './user-dashboard/user-dashboard.component';
import { ApplicationsComponent } from './user-dashboard/applications/applications.component';
import {DashboardOverviewComponent} from './user-dashboard/dashboard-overview/dashboard-overview.component';
import { DraftsComponent } from './user-dashboard/drafts/drafts.component';
import { SettingsComponent } from './user-dashboard/settings/settings.component';
import { SupportComponent } from './user-dashboard/support/support.component';
import { ApplicationDetailsComponent } from './user-dashboard/applications/application-details/application-details.component';
import { SignContractComponent } from './user-dashboard/applications/sign-contract/sign-contract.component';
import { ViewScheduleComponent } from './user-dashboard/applications/view-schedule/view-schedule.component';
import { ViewExplanationComponent } from './user-dashboard/applications/view-explanation/view-explanation.component';
import { ArchiveComponent } from './bankagent-dashboard/archive/archive.component';
import { ReportsComponent } from './bankagent-dashboard/reports/reports.component';
import { BankagentDashboardComponent } from './bankagent-dashboard/bankagent-dashboard.component';
import { BankagentApplicationsComponent } from './bankagent-dashboard/bankagent-applications/bankagent-applications.component';
import { BankagentOverviewComponent } from './bankagent-dashboard/bankagent-overview/bankagent-overview.component';
import { AdminOverviewComponent } from './admin-overview/admin-overview.component';
import { AdminReportsComponent } from './admin-reports/admin-reports.component';
import { AuthService } from './services/auth.service';





export const routes: Routes = [
  { path: '', component: HomeComponent }, 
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

  
  { 
    path: 'user-dashboard', 
    component: UserDashboardComponent,
    children: [
      { path: '', component: DashboardOverviewComponent }, // Default route for dashboard
      { path: 'applications', component: ApplicationsComponent }, // Applications route
      { path: 'applications/:id', component: ApplicationDetailsComponent },  
      { path: 'applications/sign-contract/:id', component: SignContractComponent },
      { path: 'applications/view-schedule/:id', component: ViewScheduleComponent },
      { path: 'applications/view-explanation/:id', component: ViewExplanationComponent },
      { path: 'drafts', component: DraftsComponent },
      { path: 'settings', component: SettingsComponent }, // Settings route
      { path: 'support', component: SupportComponent }, // Support route


    ],
  },
  { 
    path: 'bankagent-dashboard', 
    component: BankagentDashboardComponent,
    children: [
      { path: '', component: BankagentOverviewComponent }, 
      { path: 'applications', component: BankagentApplicationsComponent }, 
      { path: 'archive', component: ArchiveComponent },
      { path: 'reports', component: ReportsComponent }, 


    ],
  },

];