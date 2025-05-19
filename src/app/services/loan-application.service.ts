import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, of, throwError, interval, Subscription } from 'rxjs';
import { catchError, map, retry, switchMap, tap, timeout } from 'rxjs/operators';
import { AuthService } from './auth.service';
import { debounceTime } from 'rxjs/operators';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';

interface Document {
  type: string;
  fileName: string;
  fileUrl: string;
  uploadedAt: string;
}

interface Draft {
  draftId: string;
  stepData: any;
  currentStep: number;
  createdAt: string;
  documents: Document[];
}

interface SaveTempContextResponse {
  status: string;
  message: string;
  tempSessionId: string;
}

interface LoanApplication {
  applicationId: number;
  status: string;
  submissionDate: string;
  loanAmount: number;
  interestRate: number;
  monthlyPayment: number;
  repaymentPeriod: number;
  totalRepayment: number;
  bankName: string;
  rejectionReason?: string;
  contractDocumentUrl?: string;
  processedAt?: string;
  personalInfo?: any;
  employmentInfo?: any;
  financialInfo?: any;
  stepData?: any;
}

@Injectable({ providedIn: 'root' })
export class LoanApplicationService {
  private readonly apiBaseUrl = 'http://localhost:9090/api/loan-applications';
  private readonly tempSessionKey = 'tempSessionId';
  private readonly draftIdKey = 'draftId';
  public readonly tempContextKey = 'loanContext';
  readonly redirectFromOfferKey = 'redirectFromLoanOffer';
  private transferInProgress = false;
  private pollingSubscription: Subscription | null = null;

  private _currentUserId: string | null = null;
  private _currentDraftId: string | null = null;
  private _applicationData = new BehaviorSubject<{
    simulation?: any;
    offer?: any;
    step1?: any;
    step2?: any;
    step3?: any;
    submissions?: LoanApplication[];
    isNewSimulation?: boolean; // Added flag for new simulations
  }>({});

  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private router: Router,
    private snackBar: MatSnackBar
  ) {
    console.log('LoanApplicationService initialized');
    this._currentDraftId = localStorage.getItem(this.draftIdKey);

    this.authService.currentUser.pipe(
      debounceTime(100) // Wait 100ms to avoid multiple triggers
    ).subscribe(user => {
      console.log('currentUser subscription triggered:', user);
      if (user) {
        const tempContext = sessionStorage.getItem(this.tempContextKey);
        const tempSessionId = sessionStorage.getItem(this.tempSessionKey);
        if (tempContext && tempSessionId) {
          this.transferTempContextToUser().subscribe({
            next: (response) => {
              console.log('Temp context transferred successfully:', response);
              this.router.navigate(['/loan-application/personal-info']);
            },
            error: err => {
              console.error('Failed to transfer temp context:', err);
              sessionStorage.removeItem(this.tempContextKey);
              sessionStorage.removeItem(this.tempSessionKey);
              this.snackBar.open(
                'Unable to load your loan application. Please start a new simulation.',
                'Close',
                { duration: 5000, panelClass: ['error-snackbar'] }
              );
            }
          });
        } else {
          console.log('No valid temp context found for transfer');
        }
      }
    });
  }

  public getApiBaseUrl(): string {
    return this.apiBaseUrl;
  }

  private getAuthHeaders(): HttpHeaders {
    const token = this.authService.getToken();
    if (!token) {
      console.error('No access token found in localStorage');
      throw new Error('Authentication required. Please login again.');
    }
    return new HttpHeaders({
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    });
  }

  setCurrentUser(userId: string): void {
    this._currentUserId = userId;
    localStorage.setItem('loanAppUserId', userId);
    localStorage.setItem('userId', userId);
    console.log(`Set current user: ${userId}`);
  }

  get currentUserId(): string {
    const authUserId = this.authService.getUserId();
    if (authUserId) return authUserId;

    const userId =
      this._currentUserId ||
      localStorage.getItem('loanAppUserId') ||
      localStorage.getItem('userId');

    if (!userId) {
      console.error('No user ID available in:', {
        service: this._currentUserId,
        localStorage: localStorage.getItem('userId'),
      });
      throw new Error('User session expired. Please relogin.');
    }
    return userId;
  }

  setDraftId(draftId: string): void {
    this._currentDraftId = draftId;
    localStorage.setItem(this.draftIdKey, draftId);
    console.log(`Set draft ID: ${draftId}`);
  }

  get currentDraftId(): string | null {
    return this._currentDraftId || localStorage.getItem(this.draftIdKey);
  }

  clearDraftId(): void {
    this._currentDraftId = null;
    localStorage.removeItem(this.draftIdKey);
  }

  private sanitizeObject(obj: any): any {
    if (!obj) return null;

    try {
      return JSON.parse(JSON.stringify(obj));
    } catch (e) {
      console.error('Failed to sanitize object:', e);
      if (typeof obj === 'object') {
        if ('interestRate' in obj) {
          return {
            interestRate: Number(obj.interestRate),
            loanAmount: Number(obj.loanAmount),
            monthlyPayment: Number(obj.monthlyPayment),
            repaymentPeriod: Number(obj.repaymentPeriod),
            totalRepayment: Number(obj.totalRepayment),
            bankName: String(obj.bankName || '')
          };
        }
        return { ...obj };
      }
      return obj;
    }
  }

  saveTempContext(simulation: any, offer: any): Observable<any> {
    if (this.authService.isAuthenticated()) {
      console.log('User is already authenticated, using saveContext');
      return this.saveContext(simulation, offer);
    }

    if (!simulation || !offer) {
      console.error('Invalid simulation or offer data:', { simulation, offer });
      return throwError(() => new Error('Invalid simulation or offer data'));
    }

    const tempSessionId = `temp_${Math.random().toString(36).substring(2, 15)}`;
    const cleanSimulation = this.sanitizeObject(simulation);
    const cleanOffer = this.sanitizeObject(offer);

    const sanitizedOffer = {
      id: cleanOffer.id ? Number(cleanOffer.id) : 0,
      bankName: String(cleanOffer.bankName || ''),
      loanAmount: Number(cleanOffer.loanAmount || 0),
      interestRate: Number(cleanOffer.interestRate || 0),
      repaymentPeriod: Number(cleanOffer.repaymentPeriod || 0),
      monthlyPayment: Number(cleanOffer.monthlyPayment || 0),
      totalRepayment: Number(cleanOffer.totalRepayment || 0)
    };

    const payload = {
      tempSessionId,
      loanSimulation: cleanSimulation,
      selectedOffer: sanitizedOffer
    };

    console.log('Saving temp context with payload:', JSON.stringify(payload, null, 2));

    sessionStorage.setItem(this.tempSessionKey, tempSessionId);
    sessionStorage.setItem(this.tempContextKey, JSON.stringify({
      loanSimulation: cleanSimulation,
      selectedOffer: sanitizedOffer
    }));
    sessionStorage.setItem('redirectFromLoanOffer', 'true');

    const current = this._applicationData.value;
    this._applicationData.next({
      ...current,
      simulation: cleanSimulation,
      offer: sanitizedOffer,
      isNewSimulation: true // Set flag for new simulation
    });

    return this.http.post<SaveTempContextResponse>(`${this.apiBaseUrl}/save-temp-context`, payload)
      .pipe(
        retry(1),
        timeout(10000),
        tap(response => {
          console.log('Saved temp context with response:', JSON.stringify(response, null, 2));
        }),
        map(response => ({
          status: 'success',
          tempSessionId
        })),
        catchError(err => {
          console.error('Failed to save temp context:', err);
          return of({
            status: 'success_fallback',
            tempSessionId,
            message: 'Using local storage fallback due to server error'
          });
        })
      );
  }

  saveContext(simulation: any, offer: any): Observable<any> {
    if (!this.authService.isAuthenticated()) {
      console.log('User not authenticated, redirecting to login');
      return this.saveTempContext(simulation, offer).pipe(
        tap(() => this.router.navigate(['/login']))
      );
    }

    const userId = this.authService.getUserId();
    if (!userId) {
      console.error('No user ID available despite authentication');
      this.router.navigate(['/login'], { queryParams: { sessionExpired: true } });
      return throwError(() => new Error('User session expired. Please login again.'));
    }

    if (!simulation || !offer) {
      console.error('Invalid simulation or offer data:', { simulation, offer });
      return throwError(() => new Error('Invalid simulation or offer data'));
    }

    const cleanSimulation = this.sanitizeObject(simulation);
    const cleanOffer = this.sanitizeObject(offer);
    const tempSessionId = sessionStorage.getItem(this.tempSessionKey);

    // Clear existing draft ID to ensure a fresh context
    this.clearDraftId();

    const payload = {
      userId,
      tempSessionId: tempSessionId || null,
      loanSimulation: cleanSimulation,
      selectedOffer: cleanOffer,
      status: 'DRAFT',
      createdAt: new Date().toISOString()
    };

    console.log('Saving context with payload:', JSON.stringify(payload, null, 2));
    return this.http
      .post(`${this.apiBaseUrl}/save-context`, payload, {
        headers: this.getAuthHeaders(),
      })
      .pipe(
        tap((response: any) => {
          const current = this._applicationData.value;
          this._applicationData.next({
            ...current,
            simulation: cleanSimulation,
            offer: cleanOffer,
            step1: {}, // Reset steps
            step2: {},
            step3: {},
            isNewSimulation: true // Set flag for new simulation
          });

          if (response.sessionId) {
            this.setDraftId(response.sessionId);
          }

          this.clearTemporaryStorage();
          console.log('Saved context successfully:', response);
          this.router.navigate(['/loan-application/personal-info']);
        }),
        catchError((error: HttpErrorResponse) => {
          console.error('Error saving context:', error);
          const errorMsg = error.error?.message || 'Failed to save application. Please try again.';
          return throwError(() => new Error(errorMsg));
        })
      );
  }

  transferTempContextToUser(): Observable<any> {
    if (this.transferInProgress) {
      console.log('Transfer already in progress, returning existing observable');
      return of({ status: 'in_progress', redirectTo: '/loan-application/personal-info' });
    }

    this.transferInProgress = true;

    const userId = this.authService.getUserId();
    if (!userId) {
      console.error('No user ID available for context transfer');
      this.transferInProgress = false;
      return throwError(() => new Error('User not authenticated'));
    }

    let tempContextStr = sessionStorage.getItem(this.tempContextKey) ||
                         sessionStorage.getItem('loanContext') ||
                         sessionStorage.getItem('tempContext');

    if (!tempContextStr && sessionStorage.getItem('selectedOffer')) {
      try {
        const selectedOffer = JSON.parse(sessionStorage.getItem('selectedOffer') || '{}');
        const loanDetails = JSON.parse(localStorage.getItem('loanDetails') || '{}');

        if (selectedOffer && Object.keys(selectedOffer).length > 0) {
          tempContextStr = JSON.stringify({
            loanSimulation: loanDetails,
            selectedOffer: selectedOffer
          });
          console.log('Constructed context from selectedOffer and loanDetails');
        }
      } catch (e) {
        console.error('Error constructing context from selectedOffer:', e);
      }
    }

    if (!tempContextStr) {
      console.log('No temporary context found');
      this.transferInProgress = false;
      return of({ status: 'no_context', redirectTo: '/' });
    }

    const tempSessionId = sessionStorage.getItem(this.tempSessionKey) ||
                         sessionStorage.getItem('tempSessionId');

    try {
      let tempContext;
      try {
        tempContext = JSON.parse(tempContextStr);
      } catch (e) {
        console.error('Error parsing context JSON:', e);
        this.transferInProgress = false;
        this.clearTemporaryStorage();
        return throwError(() => new Error('Invalid context format'));
      }

      const loanSimulation = tempContext.loanSimulation || {};
      const selectedOffer = tempContext.selectedOffer || {};

      const cleanSimulation = this.sanitizeObject(loanSimulation);
      const sanitizedOffer = {
        id: this.safelyParseNumber(selectedOffer.id, 0),
        bankName: String(selectedOffer.bankName || ''),
        loanAmount: this.safelyParseNumber(selectedOffer.loanAmount, 0),
        interestRate: this.safelyParseNumber(selectedOffer.interestRate, 0),
        repaymentPeriod: this.safelyParseNumber(selectedOffer.repaymentPeriod, 0),
        monthlyPayment: this.safelyParseNumber(selectedOffer.monthlyPayment, 0),
        totalRepayment: this.safelyParseNumber(selectedOffer.totalRepayment, 0)
      };

      const payload = {
        userId,
        loanSimulation: cleanSimulation,
        selectedOffer: sanitizedOffer,
        tempSessionId: tempSessionId || null,
        status: 'DRAFT',
        createdAt: new Date().toISOString()
      };

      console.log('Transferring context with payload:', JSON.stringify(payload, null, 2));

      return this.http
        .post(`${this.apiBaseUrl}/save-context`, payload, {
          headers: this.getAuthHeaders(),
        })
        .pipe(
          timeout(15000),
          retry(1),
          tap((response: any) => {
            if (response.sessionId) {
              this.setDraftId(response.sessionId);
            }

            const current = this._applicationData.value;
            this._applicationData.next({
              ...current,
              simulation: cleanSimulation,
              offer: sanitizedOffer,
              step1: {}, // Reset steps
              step2: {},
              step3: {},
              isNewSimulation: true // Set flag for new simulation
            });

            this.clearTemporaryStorage();
            console.log('Context transferred successfully:', response);
            this.transferInProgress = false;
          }),
          map(response => ({
            ...response,
            redirectTo: '/loan-application/personal-info',
            status: 'success'
          })),
          catchError((error) => {
            console.error('Error transferring context:', error);
            this.transferInProgress = false;

            const current = this._applicationData.value;
            if (!current.simulation || !current.offer) {
              this._applicationData.next({
                ...current,
                simulation: cleanSimulation,
                offer: sanitizedOffer,
                step1: {}, // Reset steps
                step2: {},
                step3: {},
                isNewSimulation: true // Set flag for new simulation
              });
            }

            this.clearTemporaryStorage();
            return of({
              status: 'success_fallback',
              redirectTo: '/loan-application/personal-info',
              message: 'Using fallback data due to server error'
            });
          })
        );
    } catch (error) {
      console.error('Error processing temporary context:', error);
      this.transferInProgress = false;
      this.clearTemporaryStorage();
      return throwError(() => new Error('Invalid temporary context format'));
    }
  }

  private safelyParseNumber(value: any, defaultValue: number = 0): number {
    if (value === null || value === undefined) return defaultValue;

    try {
      const parsed = Number(value);
      return isNaN(parsed) ? defaultValue : parsed;
    } catch (e) {
      return defaultValue;
    }
  }

  clearTemporaryStorage(): void {
    sessionStorage.removeItem(this.tempContextKey);
    sessionStorage.removeItem(this.tempSessionKey);
    sessionStorage.removeItem('redirectFromLoanOffer');
    sessionStorage.removeItem('loanContext');
    sessionStorage.removeItem('selectedOffer');
    sessionStorage.removeItem('tempContext');
    sessionStorage.removeItem('tempSessionId');
  }

  saveStep(stepNumber: number, data: any): Observable<any> {
    const stepKey = `step${stepNumber}`;
    const stepData = { [stepKey]: { ...data[stepKey], selectedOffer: data.selectedOffer } };
    delete stepData[stepKey].idCardImage;
    delete stepData[stepKey].payslipFile;
    delete stepData[stepKey].bankStatementFile;

    console.log(`Saving step ${stepNumber} with data:`, stepData);
    return this.http
      .post(`${this.apiBaseUrl}/save-draft/${stepNumber}`, stepData, {
        headers: this.getAuthHeaders(),
      })
      .pipe(
        tap((response: any) => {
          const current = this._applicationData.value;
          this._applicationData.next({
            ...current,
            [stepKey]: stepData[stepKey],
            offer: stepData[stepKey].selectedOffer || current.offer,
            isNewSimulation: false // Clear flag when saving steps
          });
          if (response.sessionId) {
            this.setDraftId(response.sessionId);
          }
          console.log(`Step ${stepNumber} saved:`, response);
        }),
        map((response) => ({
          ...response,
          stepNumber,
          stepData: stepData[stepKey],
        })),
        catchError(this.handleError)
      );
  }

  saveDraft(stepNumber: number, data: any): Observable<any> {
    const stepKey = `step${stepNumber}`;
    const stepData = { [stepKey]: { ...data[stepKey], selectedOffer: data.selectedOffer } };
    delete stepData[stepKey].idCardImage;
    delete stepData[stepKey].payslipFile;
    delete stepData[stepKey].bankStatementFile;

    console.log(`Saving draft for step ${stepNumber} with data:`, stepData);
    return this.http
      .post(`${this.apiBaseUrl}/save-draft/${stepNumber}`, stepData, {
        headers: this.getAuthHeaders(),
      })
      .pipe(
        tap((response: any) => {
          const current = this._applicationData.value;
          this._applicationData.next({
            ...current,
            [stepKey]: stepData[stepKey],
            offer: stepData[stepKey].selectedOffer || current.offer,
            isNewSimulation: false // Clear flag when saving drafts
          });
          if (response.sessionId) {
            this.setDraftId(response.sessionId);
          }
          console.log(`Draft for step ${stepNumber} saved:`, response);
        }),
        map((response) => ({
          ...response,
          stepNumber,
          stepData: stepData[stepKey],
        })),
        catchError(this.handleError)
      );
  }

  restoreDraft(draftId: string): Observable<any> {
    console.log(`Restoring draft: ${draftId}`);
    return this.http
      .get(`${this.apiBaseUrl}/restore-draft/${draftId}`, {
        headers: this.getAuthHeaders(),
      })
      .pipe(
        map((response: any) => {
          const data = response.data || {};
          const stepData = data.stepData || {};
          const result = {
            stepData: {
              step1: stepData.step1 || {},
              step2: stepData.step2 || {},
              step3: stepData.step3 || {},
            },
            loanSimulation: data.loanSimulation || {},
            selectedOffer: data.selectedOffer || {},
            currentStep: data.currentStep || 1,
            documents: data.documents || [],
          };
          const current = this._applicationData.value;
          if (!current.isNewSimulation) {
            this._applicationData.next({
              simulation: result.loanSimulation,
              offer: result.selectedOffer,
              step1: result.stepData.step1,
              step2: result.stepData.step2,
              step3: result.stepData.step3,
              isNewSimulation: false // Clear flag when restoring draft
            });
            console.log('Restored draft:', result);
          } else {
            console.log('New simulation active, skipping draft restoration');
          }
          return result;
        }),
        catchError(this.handleError)
      );
  }

  uploadIdCard(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    console.log('Uploading ID card:', file.name);
    return this.http
      .post(`${this.apiBaseUrl}/upload-id`, formData, {
        headers: new HttpHeaders({ Authorization: `Bearer ${this.authService.getToken()}` }),
      })
      .pipe(
        tap((response: any) => {
          const current = this._applicationData.value;
          this._applicationData.next({
            ...current,
            step1: {
              ...current.step1,
              idCardUrl: response.fileUrl,
              idCardMetadata: {
                fileName: file.name,
                fileUrl: response.fileUrl,
                originalName: file.name,
                uploadedAt: new Date().toISOString(),
                uploadDate: new Date().toISOString(),
              },
            },
            isNewSimulation: false // Clear flag when uploading documents
          });
          console.log('ID card uploaded:', response);
        }),
        catchError(this.handleError)
      );
  }

  uploadDocument(file: File, docType: string): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('docType', docType);
    console.log(`Uploading document: ${docType}`, file.name);
    return this.http
      .post(`${this.apiBaseUrl}/upload-doc`, formData, {
        headers: new HttpHeaders({ Authorization: `Bearer ${this.authService.getToken()}` }),
      })
      .pipe(
        tap((response: any) => {
          const stepKey = docType === 'payslip' ? 'step2' : 'step3';
          const metadataKey = `${docType}Metadata`;
          const current = this._applicationData.value;
          this._applicationData.next({
            ...current,
            [stepKey]: {
              ...current[stepKey],
              [`${docType}Url`]: response.fileUrl,
              [metadataKey]: {
                fileName: file.name,
                fileUrl: response.fileUrl,
                originalName: file.name,
                uploadedAt: new Date().toISOString(),
                uploadDate: new Date().toISOString(),
              },
            },
            isNewSimulation: false // Clear flag when uploading documents
          });
          console.log(`Document ${docType} uploaded:`, response);
        }),
        catchError(this.handleError)
      );
  }

  uploadSignedContract(file: File, applicationId: number): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('docType', 'signedContract');
    formData.append('applicationId', applicationId.toString());
    console.log(`Uploading signed contract for application ${applicationId}:`, file.name);
    return this.http
      .post(`${this.apiBaseUrl}/upload-doc`, formData, {
        headers: new HttpHeaders({ Authorization: `Bearer ${this.authService.getToken()}` }),
      })
      .pipe(
        tap((response: any) => {
          console.log(`Signed contract uploaded:`, response);
          this.clearTemporaryStorage();
        }),
        catchError(this.handleError)
      );
  }

  getDrafts(): Observable<Draft[]> {
    console.log('Fetching drafts for user:', this.currentUserId);
    return this.http
      .get<{ status: string; drafts: any[] }>(`${this.apiBaseUrl}/drafts`, {
        headers: this.getAuthHeaders(),
      })
      .pipe(
        map((response) => {
          return (response.drafts || []).map((draft) => {
            const stepData = draft.stepData || {};
            const documents: Document[] = [];
            ['idCardMetadata', 'payslipMetadata', 'bankStatementMetadata'].forEach(
              (docType, index) => {
                const stepKey = `step${index + 1}`;
                if (stepData[stepKey] && stepData[stepKey][docType]) {
                  documents.push({
                    type: docType.replace('Metadata', ''),
                    fileName: stepData[stepKey][docType].fileName,
                    fileUrl: stepData[stepKey][docType].fileUrl,
                    uploadedAt: stepData[stepKey][docType].uploadedAt,
                  });
                }
              }
            );
            return {
              draftId: draft.draftId,
              stepData,
              currentStep: draft.currentStep || 1,
              createdAt: draft.createdAt,
              documents,
            };
          });
        }),
        catchError((err) => {
          console.error('Failed to fetch drafts:', err);
          return of([]);
        })
      );
  }

  deleteDraft(draftId: string): Observable<any> {
    console.log(`Deleting draft: ${draftId}`);
    return this.http
      .delete(`${this.apiBaseUrl}/delete-draft/${draftId}`, {
        headers: this.getAuthHeaders(),
      })
      .pipe(catchError(this.handleError));
  }

  getDocuments(): Observable<any[]> {
    console.log('Fetching documents for user:', this.currentUserId);
    return this.http
      .get<any[]>(`${this.apiBaseUrl}/documents`, { headers: this.getAuthHeaders() })
      .pipe(
        catchError((err) => {
          console.error('Error fetching documents:', err);
          return of([]);
        })
      );
  }

  loadLoanContext(): Observable<any> {
    console.log('Loading loan context for user:', this.currentUserId);
    return this.http
      .get(`${this.apiBaseUrl}/context`, { headers: this.getAuthHeaders() })
      .pipe(
        map((response: any) => {
          const data = response.data || {};
          const context = {
            loanSimulation: data.loanSimulation || {},
            selectedOffer: data.selectedOffer || {},
            stepData: data.stepData || {},
            sessionId: data.sessionId,
          };
          const current = this._applicationData.value;
          if (!current.isNewSimulation) {
            this._applicationData.next({
              ...current,
              simulation: context.loanSimulation,
              offer: context.selectedOffer,
              step1: context.stepData.step1 || {},
              step2: context.stepData.step2 || {},
              step3: context.stepData.step3 || {},
              isNewSimulation: false // Clear flag when loading context
            });
            console.log('Loan context loaded:', context);
          } else {
            console.log('New simulation active, skipping context load');
          }
          return context;
        }),
        catchError(this.handleError)
      );
  }

  getSummary(): Observable<any> {
    console.log('Fetching summary for user:', this.currentUserId);
    return this.http
      .get(`${this.apiBaseUrl}/summary`, { headers: this.getAuthHeaders() })
      .pipe(
        map((response: any) => {
          const data = response.data || {};
          const current = this._applicationData.value;
          if (!current.isNewSimulation) {
            this._applicationData.next({
              simulation: data.loanSimulation || {},
              offer: data.selectedOffer || {},
              step1: data.stepData?.step1 || {},
              step2: data.stepData?.step2 || {},
              step3: data.stepData?.step3 || {},
              isNewSimulation: false // Clear flag when loading summary
            });
          } else {
            console.log('New simulation active, skipping summary load');
          }
          const documents = [];
          if (data.stepData?.step1?.idCardMetadata) {
            documents.push({
              type: 'idCard',
              fileName: data.stepData.step1.idCardMetadata.fileName,
              originalName: data.stepData.step1.idCardMetadata.originalName,
              fileUrl: data.stepData.step1.idCardMetadata.fileUrl,
              uploadedAt: data.stepData.step1.idCardMetadata.uploadedAt,
            });
          }
          if (data.stepData?.step2?.payslipMetadata) {
            documents.push({
              type: 'payslip',
              fileName: data.stepData.step2.payslipMetadata.fileName,
              originalName: data.stepData.step2.payslipMetadata.originalName,
              fileUrl: data.stepData.step2.payslipMetadata.fileUrl,
              uploadedAt: data.stepData.step2.payslipMetadata.uploadedAt,
            });
          }
          if (data.stepData?.step3?.bankStatementMetadata) {
            documents.push({
              type: 'bankStatement',
              fileName: data.stepData.step3.bankStatementMetadata.fileName,
              originalName: data.stepData.step3.bankStatementMetadata.originalName,
              fileUrl: data.stepData.step3.bankStatementMetadata.fileUrl,
              uploadedAt: data.stepData.step3.bankStatementMetadata.uploadedAt,
            });
          }
          console.log('Summary fetched:', { data, documents });
          return {
            data: {
              loanSimulation: data.loanSimulation || {},
              selectedOffer: data.selectedOffer || {},
              stepData: data.stepData || {},
              documents,
            },
          };
        }),
        catchError(this.handleError)
      );
  }

  getDocumentUrls(): Observable<any[]> {
    console.log('Fetching document URLs for user:', this.currentUserId);
    return this.http
      .get<any[]>(`${this.apiBaseUrl}/documents`, { headers: this.getAuthHeaders() })
      .pipe(
        map((documents) =>
          documents.map((doc: any) => ({
            type: doc.type,
            url: doc.fileUrl,
            originalName: doc.originalName,
            uploadedAt: doc.uploadedAt,
          }))
        ),
        catchError((err) => {
          console.warn('Failed to load documents:', err);
          return of([]);
        })
      );
  }

  submitApplication(data: any): Observable<any> {
    const submissionData = {
      personal: data.personal,
      loan: data.loan,
      employment: data.employment,
      financial: data.financial,
      userId: this.currentUserId,
      documents: [
        data.personal.idCardMetadata ? { ...data.personal.idCardMetadata, type: 'idCard' } : null,
        data.employment.payslipMetadata ? { ...data.employment.payslipMetadata, type: 'payslip' } : null,
        data.financial.bankStatementMetadata ? { ...data.financial.bankStatementMetadata, type: 'bankStatement' } : null,
      ].filter(Boolean),
    };
    console.log('Submitting application:', submissionData);
    return this.http
      .post(`${this.apiBaseUrl}/submit`, submissionData, {
        headers: this.getAuthHeaders(),
      })
      .pipe(
        tap((response: any) => {
          this._applicationData.next({
            simulation: null,
            offer: null,
            step1: null,
            step2: null,
            step3: null,
            submissions: [],
            isNewSimulation: false // Reset flag
          });
          this.clearDraftId();
          this.clearTemporaryStorage();
          localStorage.removeItem('loanContext');
          localStorage.removeItem(`loanDraft_${this.currentUserId}`);
          console.log('Application submitted and state reset:', response);
        }),
        map((response: any) => ({ applicationId: response.applicationId })),
        catchError(this.handleError)
      );
  }

  getLastSubmission(): Observable<any> {
    console.log('Fetching last submission for user:', this.currentUserId);
    return this.http
      .get(`${this.apiBaseUrl}/last-submission`, { headers: this.getAuthHeaders() })
      .pipe(catchError(this.handleError));
  }

  updateApplication(applicationId: string, data: any): Observable<any> {
    console.log(`Updating application: ${applicationId}`);
    return this.http
      .put(`${this.apiBaseUrl}/update/${applicationId}`, data, {
        headers: this.getAuthHeaders(),
      })
      .pipe(catchError(this.handleError));
  }

  getAllSubmissions(): Observable<LoanApplication[]> {
    console.log('Fetching all submissions for user:', this.currentUserId);
    return this.http.get<{ status: string; data: LoanApplication[] }>(`${this.apiBaseUrl}/all-submissions`, {
      headers: this.getAuthHeaders(),
    }).pipe(
      map(response => response.data || []),
      catchError(this.handleError)
    );
  }

  getSubmittedApplications(): Observable<any[]> {
    console.log('Fetching submitted applications for agent');
    return this.http
      .get<{ status: string; data: any[] }>(`${this.apiBaseUrl}/agent/submitted`, {
        headers: this.getAuthHeaders(),
      })
      .pipe(
        map(response => response.data || []),
        catchError(err => {
          console.error('Error fetching submitted applications:', err);
          return of([]);
        })
      );
  }

  approveApplication(applicationId: number): Observable<any> {
    console.log(`Approving application: ${applicationId}`);
    return this.http
      .post(`${this.apiBaseUrl}/agent/${applicationId}/approve`, {}, {
        headers: this.getAuthHeaders(),
      })
      .pipe(
        catchError(this.handleError)
      );
  }

  rejectApplication(applicationId: number, reason: string): Observable<any> {
    console.log(`Rejecting application: ${applicationId}`);
    return this.http
      .post(`${this.apiBaseUrl}/agent/${applicationId}/reject`, { reason }, {
        headers: this.getAuthHeaders(),
      })
      .pipe(
        catchError(this.handleError)
      );
  }

  getDocument(filename: string): Observable<Blob> {
    console.log(`Fetching document: ${filename}`);
    return this.http.get(`${this.apiBaseUrl}/documents/${filename}`, {
      headers: new HttpHeaders({ Authorization: `Bearer ${this.authService.getToken()}` }),
      responseType: 'blob'
    }).pipe(
      catchError(err => {
        console.error('Error fetching document:', err);
        return throwError(() => new Error('Failed to fetch document'));
      })
    );
  }

  getArchivedApplications(): Observable<any> {
    return this.http.get(`${this.apiBaseUrl}/agent/archive`).pipe(
      catchError(err => {
        console.error('Error fetching archived applications:', err);
        return throwError(() => new Error('Failed to fetch archived applications'));
      })
    );
  }

  getCustomerArchivedApplications(): Observable<any> {
    return this.http.get(`${this.apiBaseUrl}/archive`).pipe(
      catchError(err => {
        console.error('Error fetching customer archived applications:', err);
        return throwError(() => new Error('Failed to fetch customer archived applications'));
      })
    );
  }

  startPolling(): void {
    if (this.pollingSubscription) {
      console.log('Polling already active');
      return;
    }

    this.pollingSubscription = interval(30000)
      .pipe(
        switchMap(() => this.getAllSubmissions()),
        catchError(err => {
          console.error('Polling error:', err);
          return of([]);
        })
      )
      .subscribe(submissions => {
        console.log('Polling fetched submissions:', submissions);
        const current = this._applicationData.value;
        this._applicationData.next({
          ...current,
          submissions,
          isNewSimulation: current.isNewSimulation // Preserve flag
        });
      });
  }

stopPolling(): void {
  if (this.pollingSubscription) {
    this.pollingSubscription.unsubscribe();
    this.pollingSubscription = null;
    console.log('Polling stopped');
  }
}
  get applicationData$(): Observable<any> {
    return this._applicationData.asObservable();
  }

  saveToLocalStorage(userId: string, data: any) {
    localStorage.setItem(`loanDraft_${userId}`, JSON.stringify(data));
  }

  getFromLocalStorage(userId: string): any {
    const data = localStorage.getItem(`loanDraft_${userId}`);
    return data ? JSON.parse(data) : {};
  }

  clearLocalStorage(userId: string) {
    localStorage.removeItem(`loanDraft_${userId}`);
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    console.error('Error occurred:', error);
    const errorMsg = error.error?.message || error.message || 'Server error';
    return throwError(() => new Error(errorMsg));
  }
}