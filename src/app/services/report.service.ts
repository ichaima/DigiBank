import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from './auth.service';

export interface Report {
  id: number;
  userId?: string;
  userName?: string;
  email?: string;
  issue: string;
  status: string;
  createdAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class ReportService {
  private apiUrl = 'http://localhost:9090/api/reports';

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  submitReport(report: { userId?: string, userName?: string, email?: string, issue: string }): Observable<any> {
    return this.http.post(`${this.apiUrl}/submit`, report, {
      headers: new HttpHeaders({ 'Content-Type': 'application/json' })
    }).pipe(
      catchError(error => {
        console.error('Error submitting report:', error);
        return throwError(() => new Error('Failed to submit report. Please try again.'));
      })
    );
  }

  getReports(): Observable<Report[]> {
    return this.http.get<Report[]>(this.apiUrl, {
      headers: this.authService.getAuthHeaders()
    }).pipe(
      catchError(error => {
        console.error('Error fetching reports:', error);
        return throwError(() => new Error('Failed to fetch reports.'));
      })
    );
  }

  markAsFixed(reportId: number): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/${reportId}/fix`, {}, {
      headers: this.authService.getAuthHeaders()
    }).pipe(
      catchError(error => {
        console.error('Error marking report as fixed:', error);
        return throwError(() => new Error('Failed to mark report as fixed: ' + (error.error?.message || 'Unknown error')));
      })
    );
  }
}