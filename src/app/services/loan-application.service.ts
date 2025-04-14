import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, catchError, map, Observable, of, throwError } from 'rxjs';
import { HttpHeaders } from '@angular/common/http';


@Injectable({ providedIn: 'root' })
export class LoanApplicationService {
  private readonly apiBaseUrl = 'http://localhost:9090/api';
  private _currentUserId: string | null = null;
  private _currentStep = 1;
  private _applicationData = new BehaviorSubject<{
    simulation?: any;
    offer?: any;
    step1?: any;
    step2?: any;  
    step3?: any;  
  }>({});

  constructor(private http: HttpClient) {}

  private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('access_token');
    if (!token) {
      console.error('No access token found in localStorage');
      throw new Error('Authentication required. Please login again.');
    }
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    });
  }


  setCurrentUser(userId: string): void {
    this._currentUserId = userId;
    localStorage.setItem('loanAppUserId', userId);
    localStorage.setItem('userId', userId); 
  }

  get currentUserId(): string {
    const userId = this._currentUserId || 
                  localStorage.getItem('loanAppUserId') || 
                  localStorage.getItem('userId');
    
    if (!userId) {
      console.error('No user ID available in:', {
        service: this._currentUserId,
        localStorage: localStorage.getItem('userId')
      });
      throw new Error('User session expired. Please relogin.');
    }
    return userId;
  }

  saveStep(stepNumber: number, data: any): Observable<any> {
    try {
      // Clone data to avoid modifying original
      const stepData = {...data};
      
      // Remove File objects before sending to backend
      if (stepNumber === 1 && stepData.idCardImage instanceof File) {
        delete stepData.idCardImage;
      }
      if (stepNumber === 2 && stepData.payslipFile instanceof File) {
        delete stepData.payslipFile;
      }
      if (stepNumber === 3 && stepData.bankStatementFile instanceof File) {
        delete stepData.bankStatementFile;
      }
  
      const current = this._applicationData.value;
      this._applicationData.next({ ...current, [`step${stepNumber}`]: data });
      
      return this.http.patch(
        `${this.apiBaseUrl}/loan-applications/step/${this.currentUserId}/${stepNumber}`,
        stepData,
        { headers: this.getAuthHeaders() }
      );
    } catch (error) {
      console.error('Failed to save step:', error);
      return throwError(() => error);
    }
  }

  uploadIdCard(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    
    return this.http.post(
      `${this.apiBaseUrl}/loan-applications/upload-id/${this.currentUserId}`,
      formData,
      { 
        headers: new HttpHeaders({
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        })
      }
    );
  }

  uploadDocument(file: File, docType: string): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', docType);
    
    return this.http.post(
      `${this.apiBaseUrl}/loan-applications/upload-doc/${this.currentUserId}`,
      formData,
      { 
        headers: new HttpHeaders({
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        })
      }
    );
  }

  saveDraft(stepNumber: number, data: any): Observable<any> {
    return this.http.post(
      `${this.apiBaseUrl}/loan-applications/save-draft/${this.currentUserId}`,
      { step: stepNumber, data },
      { headers: this.getAuthHeaders() }
    );
  }

  getDrafts(): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.apiBaseUrl}/loan-applications/drafts/${this.currentUserId}`,
      { headers: this.getAuthHeaders() }
    );
  }

  restoreDraft(draftId: string): Observable<any> {
    return this.http.get(
      `${this.apiBaseUrl}/loan-applications/restore-draft/${draftId}`,
      { headers: this.getAuthHeaders() }
    );
  }

  savePreLoginContext(simulation: any, offer: any): Observable<any> {
    // Ensure we have valid data
    if (!simulation || !offer) {
      return throwError(() => new Error('Invalid simulation or offer data'));
    }
  
    // Update local state immediately
    this._applicationData.next({
      ...this._applicationData.value,
      simulation: { ...simulation, selectedOffer: offer }
    });
  
    // Prepare payload with proper structure
    const payload = {
      userId: this.currentUserId,
      loanSimulation: simulation,
      selectedOffer: offer
    };
  
    return this.http.post(
      `${this.apiBaseUrl}/loan-applications/save-context`,
      payload,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(err => {
        console.error('Failed to save context:', err);
        // Keep local data even if backend save fails
        return of(payload);
      })
    );
  }

  get applicationData$() {
    return this._applicationData.asObservable();
  }

  submitApplication(): Observable<any> {
    return this.http.post<any>(
      `${this.apiBaseUrl}/loan-applications/submit/${this.currentUserId}`,
      {},
      { headers: this.getAuthHeaders() }
    ).pipe(
      map(response => {
        // Normalize response structure
        return response.data ? response : { data: response };
      }),
      catchError(err => {
        // Enhanced error parsing
        let errorMsg = err.error?.message || 'Submission failed';
        if (err.error?.missingSections) {
          errorMsg += ` (Missing: ${Object.keys(err.error.missingSections).join(', ')})`;
        }
        return throwError(() => new Error(errorMsg));
      })
    );
  }

  // Add this method
  loadLoanContext(): Observable<any> {
    return this.http.get<any>(
      `${this.apiBaseUrl}/loan-applications/context/${this.currentUserId}`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      map((response: any) => {
        if (response?.data) {
          return {
            loanSimulation: response.data.loanSimulation || {},
            selectedOffer: response.data.selectedOffer || {}
          };
        }
        return null;
      }),
      catchError(err => {
        console.warn('Failed to load context from backend', err);
        return of(null);
      })
    );
  }
  

  getDocumentUrls(userId: string): Observable<any> {
    return this.http.get(
      `${this.apiBaseUrl}/loan-applications/documents/${this.currentUserId}`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(err => {
        console.warn('Failed to load documents', err);
        return of(null);
      })
    );
  }

  // Add to LoanApplicationService
  getLastSubmission(): Observable<any> {
    return this.http.get(
      `${this.apiBaseUrl}/loan-applications/last-submission/${this.currentUserId}`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(err => {
        console.error('Failed to load last submission', err);
        return throwError(() => err);
      })
    );
  }

  generatePdf(applicationId: string): Observable<Blob> {
    return this.http.get(
      `${this.apiBaseUrl}/loan-applications/generate-pdf/${applicationId}`,
      { 
        headers: this.getAuthHeaders(),
        responseType: 'blob' 
      }
    );
  }

  updateApplication(applicationId: string, data: any): Observable<any> {
    return this.http.patch(
      `${this.apiBaseUrl}/loan-applications/${applicationId}`,
      data,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(err => {
        console.error('Failed to update application:', err);
        return throwError(() => new Error('Failed to save application data'));
      })
    );
  }
  }