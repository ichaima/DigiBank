import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { catchError, switchMap, tap } from 'rxjs/operators';
import { Router } from '@angular/router';
import { jwtDecode } from 'jwt-decode';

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
  private tokenExpirationTimer: any;
  private loginAttemptInProgress = false;

  constructor(
    private http: HttpClient,
    private router: Router
  ) {
    const storedUser = localStorage.getItem('currentUser');
    this.currentUserSubject = new BehaviorSubject<any>(
      storedUser ? JSON.parse(storedUser) : null
    );
    this.currentUser = this.currentUserSubject.asObservable();
    
    // Auto renew token if authenticated
    if (this.isAuthenticated()) {
      this.setTokenTimer(this.getToken()!);
    }
  }

  public get currentUserValue() {
    return this.currentUserSubject.value;
  }

  login(username: string, password: string): Observable<any> {
    // Prevent concurrent login attempts
    if (this.loginAttemptInProgress) {
      return throwError(() => new Error('Login already in progress'));
    }
    
    this.loginAttemptInProgress = true;
    
    // Create a clean login payload without any potentially corrupted data
    const payload: any = {
      username,
      password
    };
    
    // Handle temporary session ID more carefully
    try {
      const tempSessionId = sessionStorage.getItem('tempSessionId');
      if (tempSessionId && tempSessionId.trim() !== '') {
        // Validate that it's a properly formatted ID (e.g., a UUID or numeric string)
        if (/^[a-zA-Z0-9-]+$/.test(tempSessionId)) {
          payload.tempSessionId = tempSessionId;
        } else {
          console.warn('Found invalid tempSessionId format, not including in login request');
        }
      }
    } catch (e) {
      console.error('Error processing tempSessionId:', e);
      // Continue login without the tempSessionId
    }

    console.log('Login payload:', { ...payload, password: '******' });

    return this.http.post<any>(`${this.apiUrl}/auth/login`, payload, {
      headers: new HttpHeaders({ 'Content-Type': 'application/json' })
    }).pipe(
      switchMap((response) => {
        console.log('Login response:', response);
        if (response && response.data) {
          const userData = response.data;
          // Store all necessary data
          localStorage.setItem('currentUser', JSON.stringify(userData));
          localStorage.setItem('access_token', userData.access_token);
          localStorage.setItem('refresh_token', userData.refresh_token);
          localStorage.setItem('userId', userData.userId);
          localStorage.setItem('loanAppUserId', userData.userId);
          
          this.currentUserSubject.next(userData);
          this.setTokenTimer(userData.access_token);
          
          this.loginAttemptInProgress = false;
          return of(response);
        }
        this.loginAttemptInProgress = false;
        return throwError(() => new Error('Invalid response structure.'));
      }),
      catchError((error) => {
        this.loginAttemptInProgress = false;
        console.error('Login failed:', error);
        
        // Check if this is a server error
        if (error.status === 500) {
          // Provide a more informative error
          const enhancedError = {
            ...error,
            message: 'Server error occurred during login. Please try again or contact support.',
            originalError: error
          };
          return throwError(() => enhancedError);
        }
        
        return throwError(() => error);
      })
    );
  }

  private isTokenExpired(token: string): boolean {
    if (!token) return true;
    
    try {
      const decoded: any = jwtDecode(token);
      const currentTime = Date.now() / 1000;
      return decoded.exp < currentTime;
    } catch (e) {
      return true;
    }
  }

  private setTokenTimer(token: string): void {
    try {
      const decoded: any = jwtDecode(token);
      const expirationDuration = (decoded.exp * 1000) - Date.now();
      
      // Clear existing timer if any
      if (this.tokenExpirationTimer) {
        clearTimeout(this.tokenExpirationTimer);
      }
      
      // Set new timer (30 seconds before expiration)
      if (expirationDuration > 0) {
        this.tokenExpirationTimer = setTimeout(() => {
          this.attemptTokenRefresh().subscribe();
        }, expirationDuration - 30000);
      }
    } catch (e) {
      console.error('Error setting token timer:', e);
    }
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
    return this.http.post(`${this.apiUrl}/auth/signup`, userData, {
      headers: new HttpHeaders({ 'Content-Type': 'application/json' })
    }).pipe(catchError((error) => throwError(() => error)));
  }

  forgotPassword(email: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/auth/forgot-password`, { email }, {
      headers: new HttpHeaders({ 'Content-Type': 'application/json' })
    }).pipe(
      catchError((error) => {
        console.error('Forgot password failed:', error);
        return throwError(() => error);
      })
    );
  }

  resetPassword(token: string, newPassword: string): Observable<any> {
    return this.http.post<{ 
      status: string; 
      message: string; 
      redirectUrl?: string 
    }>(`${this.apiUrl}/auth/reset-password`, 
      { token, newPassword },
      { headers: new HttpHeaders({ 'Content-Type': 'application/json' }) }
    ).pipe(
      tap((response) => {
        if (response.redirectUrl) {
          window.location.href = response.redirectUrl;
        }
      }),
      catchError((error) => {
        console.error('Reset password failed:', error);
        return throwError(() => error);
      })
    );
  }

  logout(redirect: boolean = true): void {
    console.log('Logging out, redirect:', redirect);
    localStorage.removeItem('currentUser');
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('userId');
    localStorage.removeItem('loanAppUserId');
    
    if (this.tokenExpirationTimer) {
      clearTimeout(this.tokenExpirationTimer);
    }
    this.currentUserSubject.next(null);
    
    if (redirect) {
      this.router.navigate(['/login']);
    }
  }

  isAuthenticated(redirect: boolean = false): boolean {
    const token = this.getToken();
    if (!token || this.isTokenExpired(token)) {
      console.log('No token or token expired, clearing session, redirect:', redirect);
      this.logout(redirect); // Pass redirect flag
      return false;
    }
    console.log('Token valid, user authenticated');
    return true;
  }

  getToken(): string | null {
    return localStorage.getItem('access_token') || null;
  }

  getUserId(): string | null {
    const token = this.getToken();
    if (!token || this.isTokenExpired(token)) {
      console.log('No token or token expired in getUserId, clearing session');
      this.logout(false); // Don't redirect
      return null;
    }
    const user = localStorage.getItem('currentUser');
    if (user) {
      const parsedUser = JSON.parse(user);
      if (parsedUser.userId) {
        return parsedUser.userId;
      }
    }
    const userId = localStorage.getItem('userId');
    if (!userId) {
      console.error('No userId found despite valid token');
      this.logout(false); // Don't redirect
      return null;
    }
    return userId;
  }
  attemptTokenRefresh(): Observable<any> {
    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken) {
      this.logout();
      return throwError(() => new Error('No refresh token available'));
    }
    
    return this.http.post(`${this.apiUrl}/auth/refresh`, 
      { refresh_token: refreshToken }, 
      { headers: new HttpHeaders({ 'Content-Type': 'application/json' }) }
    ).pipe(
      tap((response: any) => {
        if (response && response.data && response.data.access_token) {
          // Update stored tokens
          localStorage.setItem('access_token', response.data.access_token);
          localStorage.setItem('refresh_token', response.data.refresh_token);
          
          // Update timer with new token
          this.setTokenTimer(response.data.access_token);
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
    return this.http.get<UserSession>(`${this.apiUrl}/loan-applications/context`, {
      headers: this.getAuthHeaders()
    }).pipe(
      catchError((err) => {
        console.error('Failed to fetch loan session:', err);
        return throwError(() => err);
      })
    );
  }
}