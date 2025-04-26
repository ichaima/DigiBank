import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { catchError, map, switchMap, tap } from 'rxjs/operators';
import { AuthService } from './auth.service';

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

@Injectable({ providedIn: 'root' })
export class LoanApplicationService {
  private readonly apiBaseUrl = 'http://localhost:9090/api/loan-applications';
  private _currentUserId: string | null = null;
  private _currentDraftId: string | null = null;
  private _applicationData = new BehaviorSubject<{
    simulation?: any;
    offer?: any;
    step1?: any;
    step2?: any;
    step3?: any;
  }>({});

  constructor(private http: HttpClient, private authService: AuthService) {}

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
    localStorage.setItem('draftId', draftId);
    console.log(`Set draft ID: ${draftId}`);
  }

  get currentDraftId(): string | null {
    return this._currentDraftId || localStorage.getItem('draftId');
  }

  saveTempContext(simulation: any, offer: any): Observable<any> {
    if (!simulation || !offer) {
      console.error('Invalid simulation or offer data:', { simulation, offer });
      return throwError(() => new Error('Invalid simulation or offer data'));
    }
    const payload = {
      loanSimulation: simulation,
      selectedOffer: offer,
    };
    console.log('Saving temp context with payload:', payload);
    return this.http.post(`${this.apiBaseUrl}/save-temp-context`, payload).pipe(
      tap((response: any) => {
        const current = this._applicationData.value;
        this._applicationData.next({
          ...current,
          simulation,
          offer,
        });
        sessionStorage.setItem('tempSessionId', response.tempSessionId);
        console.log('Saved temp context:', response);
      }),
      catchError(this.handleError)
    );
  }

  saveContext(simulation: any, offer: any): Observable<any> {
    const tempSessionId = sessionStorage.getItem('tempSessionId');
    if (!simulation || !offer || !tempSessionId) {
      console.error('Invalid data for saveContext:', { simulation, offer, tempSessionId });
      return throwError(() => new Error('Invalid simulation, offer, or tempSessionId'));
    }
    const payload = {
      loanSimulation: simulation,
      selectedOffer: offer,
      tempSessionId,
    };
    console.log('Saving context with payload:', payload);
    return this.http
      .post(`${this.apiBaseUrl}/save-context`, payload, {
        headers: this.getAuthHeaders(),
      })
      .pipe(
        tap((response: any) => {
          const current = this._applicationData.value;
          this._applicationData.next({
            ...current,
            simulation,
            offer,
          });
          if (response.sessionId) {
            this.setDraftId(response.sessionId);
          }
          console.log('Saved context:', response);
        }),
        catchError(this.handleError)
      );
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
          this._applicationData.next({
            simulation: result.loanSimulation,
            offer: result.selectedOffer,
            step1: result.stepData.step1,
            step2: result.stepData.step2,
            step3: result.stepData.step3,
          });
          console.log('Restored draft:', result);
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
          });
          console.log(`Document ${docType} uploaded:`, response);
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
          this._applicationData.next({
            ...this._applicationData.value,
            simulation: context.loanSimulation,
            offer: context.selectedOffer,
            step1: context.stepData.step1 || {},
            step2: context.stepData.step2 || {},
            step3: context.stepData.step3 || {},
          });
          console.log('Loan context loaded:', context);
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
          this._applicationData.next({
            simulation: data.loanSimulation || {},
            offer: data.selectedOffer || {},
            step1: data.stepData?.step1 || {},
            step2: data.stepData?.step2 || {},
            step3: data.stepData?.step3 || {},
          });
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
          this._applicationData.next({});
          this._currentDraftId = null;
          localStorage.removeItem('draftId');
          localStorage.removeItem('loanContext');
          sessionStorage.removeItem('loanContext');
          sessionStorage.removeItem('selectedOffer');
          console.log('Application submitted:', response);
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