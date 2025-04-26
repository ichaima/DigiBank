import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { catchError, switchMap, tap } from 'rxjs/operators';
import { Router } from '@angular/router';
import { LoanApplicationService } from './loan-application.service';

export interface UserSession {
  id: string;
  userId: string;
  stepData?: any;
  loanSimulation?: any;
  selectedOffer?: any;
  applicationStatus: string;
  currentStep?: number;
  createdAt: string;
  updatedAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = 'http://localhost:9090/api';
  private currentUserSubject: BehaviorSubject<any>;
  public currentUser: Observable<any>;

  constructor(
    private http: HttpClient,
    private router: Router
  ) {
    const storedUser = localStorage.getItem('currentUser');
    this.currentUserSubject = new BehaviorSubject<any>(
      storedUser ? JSON.parse(storedUser) : null
    );
    this.currentUser = this.currentUserSubject.asObservable();
  }

  public get currentUserValue() {
    return this.currentUserSubject.value;
  }

  login(username: string, password: string): Observable<any> {
    const tempSessionId = sessionStorage.getItem('tempSessionId');
    const payload = {
      username,
      password,
      tempSessionId: tempSessionId || undefined
    };
    return this.http
      .post<any>(`${this.apiUrl}/auth/login`, payload, {
        headers: new HttpHeaders({ 'Content-Type': 'application/json' })
      })
      .pipe(
        switchMap((response) => {
          if (response && response.data) {
            const userData = response.data;
            localStorage.setItem('currentUser', JSON.stringify(userData));
            localStorage.setItem('access_token', userData.access_token);
            localStorage.setItem('refresh_token', userData.refresh_token);
            localStorage.setItem('userId', userData.userId);
            localStorage.setItem('loanAppUserId', userData.userId);
            this.currentUserSubject.next(userData);
            sessionStorage.removeItem('tempSessionId');
            return of(response);
          }
          return throwError(() => new Error('Invalid response structure.'));
        }),
        catchError((error) => {
          console.error('Login failed:', error);
          return throwError(() => error);
        })
      );
  }

  getAuthHeaders(): HttpHeaders {
    const token = this.getToken();
    if (!token) {
      console.error('No access token found!');
      return new HttpHeaders();
    }
    return new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
  }

  signup(userData: any): Observable<any> {
    return this.http
      .post(`${this.apiUrl}/auth/signup`, userData, {
        headers: new HttpHeaders({ 'Content-Type': 'application/json' })
      })
      .pipe(catchError((error) => throwError(() => error)));
  }

  logout(): void {
    localStorage.removeItem('currentUser');
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('userId');
    localStorage.removeItem('loanAppUserId');
    this.currentUserSubject.next(null);
    this.router.navigate(['/login']);
  }

  isAuthenticated(): boolean {
    return !!this.getToken();
  }

  getToken(): string | null {
    return localStorage.getItem('access_token') || null;
  }

  getUserId(): string | null {
    const user = localStorage.getItem('currentUser');
    if (user) {
      const parsedUser = JSON.parse(user);
      return parsedUser.userId || null;
    }
    return localStorage.getItem('userId') || null;
  }

  attemptTokenRefresh(): Observable<any> {
    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token available'));
    }
    return this.http
      .post(`${this.apiUrl}/auth/refresh`, { refresh_token: refreshToken }, {
        headers: new HttpHeaders({ 'Content-Type': 'application/json' })
      })
      .pipe(
        tap((response: any) => {
          if (response && response.data && response.data.access_token) {
            localStorage.setItem('access_token', response.data.access_token);
            localStorage.setItem('refresh_token', response.data.refresh_token);
          }
        }),
        catchError((error) => {
          console.error('Token refresh failed:', error);
          this.logout();
          return throwError(() => error);
        })
      );
  }

  getLoanSession(): Observable<UserSession> {
    return this.http
      .get<UserSession>(`${this.apiUrl}/loan-applications/context`, {
        headers: this.getAuthHeaders()
      })
      .pipe(
        catchError((err) => {
          console.error('Failed to fetch loan session:', err);
          return throwError(() => err);
        })
      );
  }
}