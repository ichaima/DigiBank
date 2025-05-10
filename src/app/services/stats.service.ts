import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, retry, timeout } from 'rxjs/operators';
import { AuthService } from './auth.service';

export interface Stats {
  totalUsers: number;
  totalLoanApplications: number;
  pendingLoanApplications: number;
  totalFeedbackReports: number;
  pendingFeedbackReports: number;
  loanApplicationStatuses: { [key: string]: number };
  feedbackReportStatuses: { [key: string]: number };
}

@Injectable({
  providedIn: 'root'
})
export class StatsService {
  private apiUrl = 'http://localhost:9090/api/admin/stats';

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  getStats(): Observable<Stats> {
    return this.http.get<Stats>(this.apiUrl, {
      headers: this.authService.getAuthHeaders()
    }).pipe(
      timeout(5000), // 5-second timeout
      retry(1), // Retry once
      catchError(error => {
        console.error('Error fetching stats:', error);
        return throwError(() => new Error('Failed to fetch stats. Please try again.'));
      })
    );
  }
}