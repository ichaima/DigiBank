import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable, throwError, of } from 'rxjs';
import { Router } from '@angular/router';
import { map, switchMap, catchError } from 'rxjs/operators';
import { UserSession } from '../models/user-session.model';
import { LoanApplicationService } from './loan-application.service';


@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private apiUrl = 'http://localhost:9090/api'; 
  private currentUserSubject: BehaviorSubject<any>;
  public currentUser: Observable<any>;

  constructor(private http: HttpClient, private router: Router, private loanAppService: LoanApplicationService) {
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
    return this.http.post<any>(`${this.apiUrl}/auth/login`, { username, password }, {
      headers: new HttpHeaders({ 'Content-Type': 'application/json' })
    }).pipe(
      switchMap((response) => {
        if (response && response.data) {
          const userData = response.data;

          this.loanAppService.setCurrentUser(userData.userId);

  
          // Store user session
          localStorage.setItem('currentUser', JSON.stringify(userData));
          localStorage.setItem('access_token', userData.access_token);
          localStorage.setItem('userId', userData.userId);
          this.currentUserSubject.next(userData);
  
          // Check for existing loan offer
          const savedOffer = sessionStorage.getItem('selectedOffer');
          if (savedOffer) {
            const offer = JSON.parse(savedOffer);
            const loanApplication = {
              userId: userData.userId,
              selectedOffer: JSON.stringify(offer),
              applicationStatus: 'IN_PROGRESS'
            };
  
            return this.saveLoanSession(loanApplication).pipe(
              switchMap(() => {
                sessionStorage.removeItem('selectedOffer');
                // Return enriched response
                return of({
                  ...response,
                  isLoanApplication: true,
                  shouldContinueLoan: true
                });
              }),
              catchError(err => {
                console.error('Error saving loan session:', err);
                sessionStorage.removeItem('selectedOffer');
                // Return basic response as observable
                return of({
                  ...response,
                  saveError: true
                });
              })
            );
          }
          return of(response); // Wrap in of() to return observable
        } else {
          return throwError(() => new Error("Invalid response structure."));
        }
      }),
      catchError(error => {
        console.error('Login failed:', error);
        return throwError(() => error);
      })
    );
  }

  getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('access_token');
    if (!token) {
        console.error("No access token found!");
        return new HttpHeaders({ 'Content-Type': 'application/json' });
    }
    return new HttpHeaders({
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    });
  }

  // Changed to match backend endpoint
  saveLoanSession(sessionData: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/loan-applications/save-session`, sessionData, {
        headers: this.getAuthHeaders()
    });
  }

  applyForLoan(loanData: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/loan-applications`, loanData, {
        headers: this.getAuthHeaders()
    });
 }

  signup(userData: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/signup`, userData, {
      headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
    });
  }

  logout() {
    localStorage.removeItem('currentUser');
    localStorage.removeItem('userId'); 
    this.currentUserSubject.next(null);
    this.router.navigate(['/login']);
  }

  isAuthenticated(): boolean {
    return !!this.getToken();
  }

  getToken(): string | null {
    return this.currentUserValue?.access_token || null;
  }

  getUserId(): string | null {
    const user = localStorage.getItem('currentUser');
    if (user) {
      const parsedUser = JSON.parse(user);
      return parsedUser.userId || null; 
    }
    return null;
  }
  getLoanSession(userId: string): Observable<UserSession> {
    return this.http.get<UserSession>(
      `${this.apiUrl}/loan-applications/session/${userId}`,
      { headers: this.getAuthHeaders() }
    );
  }
}

