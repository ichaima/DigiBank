import { Component, OnInit, ViewChild, ElementRef, OnDestroy } from '@angular/core';
import { LoanApplicationService } from '../../services/loan-application.service';
import { AuthService } from '../../services/auth.service';
import { Router, RouterModule } from '@angular/router';
import { animate, state, style, transition, trigger } from '@angular/animations';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PdfViewerModule } from 'ng2-pdf-viewer';
import { Subscription, Observable, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import * as PDFLibNS from 'pdf-lib';

declare const SignaturePad: any; // From signature_pad
declare const PDFLib: any; // From pdf-lib.js

interface Document {
  type: string;
  fileName?: string;
  fileUrl: string;
  uploadedAt?: string;
  originalName?: string;
}

interface LoanApplication {
  id?: number;
  applicationId?: number;
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'ADDITIONAL_INFO_REQUIRED' | 'SIGNED';
  submissionDate: string;
  loanAmount: number;
  interestRate: number;
  monthlyPayment: number;
  repaymentPeriod: number;
  totalRepayment: number;
  bankName: string;
  fullName?: string;
  userName?: string;
  userEmail?: string;
  documents?: Document[];
  lastUpdated?: string;
  rejectionReason?: string;
  contractDocumentUrl?: string;
  isExpanded?: boolean;
  personalInfo?: any;
  employmentInfo?: any;
  financialInfo?: any;
  signedContractInfo?: any;
  loanSimulation?: any;
  selectedOffer?: any;
}

@Component({
  selector: 'app-applications',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, PdfViewerModule],
  templateUrl: './applications.component.html',
  styleUrls: ['./applications.component.css'],
  providers: [DatePipe],
  animations: [
    trigger('detailExpand', [
      state('collapsed', style({ height: '0px', minHeight: '0', opacity: 0 })),
      state('expanded', style({ height: '*', opacity: 1 })),
      transition('expanded <=> collapsed', animate('300ms cubic-bezier(0.4, 0.0, 0.2, 1)')),
    ]),
    trigger('statusChange', [
      transition('* => *', [
        style({ opacity: 0.5, transform: 'scale(0.95)' }),
        animate('300ms ease-out', style({ opacity: 1, transform: 'scale(1)' })),
      ]),
    ]),
    trigger('modal', [
      state('open', style({ opacity: 1, transform: 'scale(1)' })),
      state('closed', style({ opacity: 0, transform: 'scale(0.95)', display: 'none' })),
      transition('open <=> closed', animate('300ms ease-in-out')),
    ]),
    trigger('fadeIn', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(10px)' }),
        animate('500ms ease-out', style({ opacity: 1, transform: 'translateY(0)' })),
      ]),
    ]),
  ],
})
export class ApplicationsComponent implements OnInit, OnDestroy {
  applications: LoanApplication[] = [];
  isLoading = true;
  expandedApplication: LoanApplication | null = null;
  showSignModal = false;
  selectedApplication: LoanApplication | null = null;
  pdfSrc: string | null | undefined = null;
  pdfBlob: Blob | null = null;
  signaturePad: any;
  isSigning = false;
  private userSub: Subscription | null = null;
  private destroy$ = new Subject<void>();

  @ViewChild('signatureCanvas', { static: false }) signatureCanvas!: ElementRef<HTMLCanvasElement>;

  statusIcons: { [key in LoanApplication['status']]: string } = {
    SUBMITTED: 'far fa-paper-plane text-blue-500',
    UNDER_REVIEW: 'fas fa-search-dollar text-purple-500 animate-pulse',
    APPROVED: 'fas fa-check-circle text-green-500',
    REJECTED: 'fas fa-times-circle text-red-500',
    ADDITIONAL_INFO_REQUIRED: 'fas fa-info-circle text-amber-500',
    SIGNED: 'fas fa-file-signature text-blue-600',
  };

  statusColors: { [key in LoanApplication['status']]: string } = {
    SUBMITTED: 'bg-blue-100 text-blue-800',
    UNDER_REVIEW: 'bg-purple-100 text-purple-800',
    APPROVED: 'bg-green-100 text-green-800',
    REJECTED: 'bg-red-100 text-red-800',
    ADDITIONAL_INFO_REQUIRED: 'bg-amber-100 text-amber-800',
    SIGNED: 'bg-blue-100 text-blue-800',
  };

  constructor(
    private loanAppService: LoanApplicationService,
    private authService: AuthService,
    private router: Router,
    private snackBar: MatSnackBar,
    private datePipe: DatePipe
  ) {
    this.loanAppService = loanAppService as LoanApplicationService & {
      getDocument: (filename: string) => Observable<Blob>;
    };
  }

  ngOnInit(): void {
    (window as any).pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.10.377/pdf.worker.min.js';
    this.userSub = this.authService.currentUser.subscribe(user => {
      if (user && this.authService.isAuthenticated()) {
        this.loadApplications();
        this.loanAppService.startPolling();
        this.loanAppService.applicationData$.pipe(takeUntil(this.destroy$)).subscribe(data => {
          if (data.submissions) {
            this.applications = (data.submissions as LoanApplication[])
              .filter((app: LoanApplication) => ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'ADDITIONAL_INFO_REQUIRED'].includes(app.status))
              .map((app: LoanApplication) => ({
                id: app.applicationId || app.id,
                status: app.status || 'SUBMITTED',
                submissionDate: app.submissionDate,
                loanAmount: app.loanAmount,
                interestRate: app.interestRate,
                monthlyPayment: app.monthlyPayment,
                repaymentPeriod: app.repaymentPeriod,
                totalRepayment: app.totalRepayment,
                bankName: app.bankName,
                fullName: app.fullName || app.userName,
                documents: this.extractDocuments(app),
                lastUpdated: app.lastUpdated || app.submissionDate,
                rejectionReason: app.rejectionReason || '',
                contractDocumentUrl: app.contractDocumentUrl,
                isExpanded: this.applications.find((a: LoanApplication) => a.id === app.applicationId)?.isExpanded || false,
              }))
              .sort((a: LoanApplication, b: LoanApplication) =>
                new Date(b.submissionDate).getTime() - new Date(a.submissionDate).getTime()
              );
            if (data.submissions.some((app: LoanApplication) => app.status === 'SIGNED')) {
              this.snackBar.open('A signed application has been moved to Archive.', 'View Archive', {
                duration: 5000,
                panelClass: ['success-snackbar'],
              }).onAction().subscribe(() => {
                this.router.navigate(['/user-dashboard/customer-archive']);
              });
            }
            console.log('Updated applications from polling:', this.applications);
          }
        });
      }
    });
  }

  ngOnDestroy(): void {
    if (this.userSub) {
      this.userSub.unsubscribe();
    }
    this.loanAppService.stopPolling();
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadApplications(): void {
    this.isLoading = true;
    this.loanAppService.getAllSubmissions().subscribe({
      next: (response: any) => {
        if (Array.isArray(response.data)) {
          this.applications = response.data
            .filter((app: LoanApplication) => ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'ADDITIONAL_INFO_REQUIRED'].includes(app.status))
            .map((appData: LoanApplication) => ({
              id: appData.applicationId || appData.id,
              status: appData.status || 'SUBMITTED',
              submissionDate: appData.submissionDate,
              loanAmount: appData.loanAmount,
              interestRate: appData.interestRate,
              monthlyPayment: appData.monthlyPayment,
              repaymentPeriod: appData.repaymentPeriod,
              totalRepayment: appData.totalRepayment,
              bankName: appData.bankName,
              fullName: appData.fullName || appData.userName,
              documents: this.extractDocuments(appData),
              lastUpdated: appData.lastUpdated || appData.submissionDate,
              rejectionReason: appData.rejectionReason || '',
              contractDocumentUrl: appData.contractDocumentUrl,
              isExpanded: false,
            }))
            .sort((a: LoanApplication, b: LoanApplication) =>
              new Date(b.submissionDate).getTime() - new Date(a.submissionDate).getTime()
            );
          console.log('Loaded applications:', this.applications);
        } else {
          console.warn('Invalid response format:', response);
          this.applications = [];
        }
        this.isLoading = false;
      },
      error: (err: Error) => {
        console.error('Failed to load applications:', err);
        this.snackBar.open('Failed to load applications. Please try again.', 'Close', {
          duration: 5000,
          panelClass: ['error-snackbar'],
        });
        this.isLoading = false;
      },
    });
  }

  private extractDocuments(appData: any): Document[] {
    const documents: Document[] = [];
    if (!appData.stepData) {
      if (appData.contractDocumentUrl) {
        documents.push({
          type: 'Contract',
          fileName: 'Loan Contract',
          fileUrl: appData.contractDocumentUrl,
          uploadedAt: appData.lastUpdated,
        });
      }
      return documents;
    }
    try {
      const docTypes = [
        { key: 'idCardMetadata', name: 'ID Document' },
        { key: 'payslipMetadata', name: 'Payslip' },
        { key: 'bankStatementMetadata', name: 'Bank Statement' },
        { key: 'signedContractMetadata', name: 'Signed Contract' },
      ];
      const stepData = appData.stepData;
      docTypes.forEach(docType => {
        const stepNum = docTypes.indexOf(docType) + 1;
        const step = stepData[`step${stepNum}`];
        if (step && step[docType.key]) {
          const metadata = step[docType.key];
          if (metadata.fileName && metadata.fileUrl) {
            documents.push({
              type: docType.name,
              fileName: metadata.fileName,
              fileUrl: metadata.fileUrl,
              uploadedAt: metadata.uploadedAt || metadata.uploadDate,
            });
          }
        }
      });
      if (appData.contractDocumentUrl) {
        documents.push({
          type: 'Contract',
          fileName: 'Loan Contract',
          fileUrl: appData.contractDocumentUrl,
          uploadedAt: appData.lastUpdated,
        });
      }
    } catch (e) {
      console.error('Error extracting documents:', e);
    }
    return documents;
  }

  toggleExpand(application: LoanApplication): void {
    this.applications.forEach((app: LoanApplication) => {
      if (app !== application) {
        app.isExpanded = false;
      }
    });
    application.isExpanded = !application.isExpanded;
    this.expandedApplication = application.isExpanded ? application : null;
  }

  formatDate(dateString: string | undefined): string {
    if (!dateString) return 'Not provided';
    return this.datePipe.transform(dateString, 'mediumDate') || 'Not provided';
  }

  formatTimestamp(dateString: string | undefined): string {
    if (!dateString) return 'Not provided';
    return this.datePipe.transform(dateString, 'MMM d, yyyy, h:mm a') || 'Not provided';
  }

  getStatusDisplay(status: LoanApplication['status']): string {
    const statusMap: Record<LoanApplication['status'], string> = {
      SUBMITTED: 'Submitted',
      UNDER_REVIEW: 'Under Review',
      APPROVED: 'Approved',
      REJECTED: 'Rejected',
      ADDITIONAL_INFO_REQUIRED: 'Info Required',
      SIGNED: 'Signed',
    };
    return statusMap[status] || status;
  }

  viewDocument(url: string): void {
    if (!url) {
      this.snackBar.open('Document not available', 'Close', {
        duration: 3000,
        panelClass: ['error-snackbar'],
      });
      return;
    }
    let finalUrl = url;
    if (!url.includes('/') && !url.startsWith('http')) {
      finalUrl = `http://localhost:9090/api/loan-applications/documents/${url}`;
    } else if (url.startsWith('/uploads/')) {
      finalUrl = `http://localhost:9090/api/loan-applications/documents/${url.split('/uploads/')[1]}`;
    }
    this.loanAppService.getDocument(finalUrl.split('/documents/')[1]).subscribe({
      next: (blob: Blob) => {
        const blobUrl = window.URL.createObjectURL(blob);
        window.open(blobUrl, '_blank');
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10000);
      },
      error: (err: any) => {
        console.error('Error viewing document:', err);
        this.snackBar.open('Failed to load document. Please try again.', 'Close', {
          duration: 3000,
          panelClass: ['error-snackbar'],
        });
      },
    });
  }

  async signContract(application: LoanApplication): Promise<void> {
    if (!application.contractDocumentUrl) {
      this.snackBar.open('Contract document not available yet', 'Close', {
        duration: 3000,
        panelClass: ['warning-snackbar'],
      });
      return;
    }
    this.selectedApplication = application;
    const filename = application.contractDocumentUrl.split('/').pop() || '';
    try {
      const blob = await this.loanAppService.getDocument(filename).toPromise();
      if (!blob) {
        throw new Error('Failed to load contract PDF');
      }
      this.pdfBlob = blob;
      this.pdfSrc = URL.createObjectURL(blob);
      this.showSignModal = true;
      setTimeout(() => {
        if (this.signatureCanvas) {
          const canvas = this.signatureCanvas.nativeElement;
          this.signaturePad = new SignaturePad(canvas, {
            backgroundColor: 'rgb(255, 255, 255)',
            penColor: 'rgb(0, 0, 0)',
          });
          canvas.width = canvas.offsetWidth;
          canvas.height = canvas.offsetHeight;
        }
      }, 0);
    } catch (err) {
      console.error('Error loading contract:', err);
      this.snackBar.open('Failed to load contract. Please try again.', 'Close', {
        duration: 3000,
        panelClass: ['error-snackbar'],
      });
    }
  }

  clearSignature(): void {
    if (this.signaturePad) {
      this.signaturePad.clear();
    }
  }

async saveSignedContract(): Promise<void> {
    if (!this.signaturePad || this.signaturePad.isEmpty()) {
      this.snackBar.open('Please provide a signature', 'Close', {
        duration: 3000,
        panelClass: ['error-snackbar'],
      });
      return;
    }
    if (!this.pdfBlob || !this.selectedApplication) {
      this.snackBar.open('Contract or application data missing', 'Close', {
        duration: 3000,
        panelClass: ['error-snackbar'],
      });
      return;
    }
    this.isSigning = true;
    try {
      const signatureDataUrl = this.signaturePad.toDataURL('image/png');
      const pdfBytes = await this.pdfBlob.arrayBuffer();
      const pdfDoc = await PDFLib.PDFDocument.load(pdfBytes);
      const pages = pdfDoc.getPages();
      const lastPage = pages[pages.length - 1];
      const { width, height } = lastPage.getSize();
      console.log('Page dimensions:', { width, height, pageCount: pages.length });

      const signatureImage = await pdfDoc.embedPng(signatureDataUrl);
      let signatureX = 150; // Fallback X
      let signatureY = height - 350; // Fallback Y (~350pt from bottom in iText Y, ~492 in PDFLib Y)
      let fieldWidth = 200;
      let fieldHeight = 50;

      // Try to get signature field coordinates
      try {
        const form = pdfDoc.getForm();
        let signatureField = form.getField('BorrowerSignature');

        // Fallback: Check all form fields if BorrowerSignature not found
        if (!signatureField) {
          const allFields = form.getFields();
          console.log('All form fields:', allFields.map((f: any) => f.getName()));
          for (const field of allFields) {
            if (field.getName().toLowerCase().includes('borrowersignature')) {
              signatureField = field;
              console.log('Found matching field:', field.getName());
              break;
            }
          }
        }

        if (signatureField) {
          console.log('Signature field details:', { name: signatureField.getName(), getWidgets: typeof signatureField.getWidgets });
          if (typeof signatureField.getWidgets === 'function') {
            const fieldWidgets = signatureField.getWidgets();
            console.log('Found widgets for BorrowerSignature:', fieldWidgets.length);
            for (const widget of fieldWidgets) {
              const rect = widget.Rect;
              const widgetPage = widget.P;
              console.log('Widget details:', {
                rect: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null,
                widgetPage: widgetPage ? pages.indexOf(widgetPage) + 1 : null
              });
              if (rect && widgetPage === lastPage) {
                // Convert iText top-down Y to PDFLib bottom-up Y
                const iTextYBottom = rect.y; // iText Y (top-down, 0 at top)
                const iTextYTop = rect.y + rect.height;
                const pdfLibYCenter = height - (iTextYBottom + rect.height / 2); // Center in field
                signatureX = rect.x;
                signatureY = pdfLibYCenter;
                fieldWidth = rect.width;
                fieldHeight = rect.height;
                console.log('Signature field widget found on last page:', {
                  fieldName: signatureField.getName(),
                  iTextYBottom: iTextYBottom,
                  iTextYTop: iTextYTop,
                  pdfLibYBottom: height - iTextYTop,
                  pdfLibYTop: height - iTextYBottom,
                  pdfLibYCenter: pdfLibYCenter,
                  x: rect.x,
                  width: rect.width,
                  height: rect.height,
                  page: pages.indexOf(widgetPage) + 1
                });
                break; // Use the first valid widget on the last page
              }
            }
            if (signatureX === 150 && signatureY === height - 350) {
              console.warn('No valid widget found on last page, using fallback coordinates');
            }
          } else {
            // Fallback: Use field rectangle if widgets are unavailable
            console.warn('getWidgets unavailable, attempting to use field rectangle');
            const fieldDict = signatureField.getPdfObject();
            const rect = fieldDict.getAsArray(PDFLib.PDFName.Rect);
            if (rect && rect.size() === 4) {
              const [x, yBottom, , yTop] = rect.toArray();
              const iTextYBottom = yBottom; // iText Y (top-down)
              const pdfLibYCenter = height - (iTextYBottom + fieldHeight / 2);
              signatureX = x;
              signatureY = pdfLibYCenter;
              console.log('Using field rectangle coordinates:', {
                fieldName: signatureField.getName(),
                iTextYBottom: iTextYBottom,
                iTextYTop: yTop,
                pdfLibYCenter: pdfLibYCenter,
                x: x,
                width: fieldWidth,
                height: fieldHeight,
                page: pages.length
              });
            } else {
              console.warn('No valid rectangle found for field, using fallback coordinates');
            }
          }
        } else {
          console.warn('BorrowerSignature field not found, using fallback coordinates');
        }
      } catch (e) {
        console.error('Error accessing signature field:', e);
        console.warn('Using fallback coordinates');
      }

      // Scale signature to fit within field (90% of field width, 80% of height)
      const signatureDims = signatureImage.scale(0.3); // Initial scale
      const maxSignatureWidth = fieldWidth * 0.9;
      const maxSignatureHeight = fieldHeight * 0.8;
      let scale = Math.min(maxSignatureWidth / signatureDims.width, maxSignatureHeight / signatureDims.height);
      signatureDims.width *= scale;
      signatureDims.height *= scale;

      // Center signature horizontally and vertically
      signatureX += (fieldWidth - signatureDims.width) / 2;
      signatureY -= signatureDims.height / 2; // Adjust to center vertically in PDFLib Y-axis

      console.log('Drawing signature at:', {
        x: signatureX,
        y: signatureY,
        width: signatureDims.width,
        height: signatureDims.height,
        page: pages.length
      });

      lastPage.drawImage(signatureImage, {
        x: signatureX,
        y: signatureY,
        width: signatureDims.width,
        height: signatureDims.height,
      });

      const modifiedPdfBytes = await pdfDoc.save();
      const signedPdfBlob = new Blob([modifiedPdfBytes], { type: 'application/pdf' });
      const appId = this.selectedApplication.id || this.selectedApplication.applicationId || Date.now();
      const signedPdfFile = new File([signedPdfBlob], `signed_contract_${appId}.pdf`, {
        type: 'application/pdf',
      });

      await this.loanAppService.uploadSignedContract(signedPdfFile, Number(appId)).toPromise();
      this.snackBar.open('Signed contract submitted successfully', 'Close', {
        duration: 3000,
        panelClass: ['success-snackbar'],
      });
      this.closeSignModal();
      this.loadApplications();
    } catch (err) {
      console.error('Error signing contract:', err);
      this.snackBar.open('Failed to sign contract. Please try again.', 'Close', {
        duration: 3000,
        panelClass: ['error-snackbar'],
      });
    } finally {
      this.isSigning = false;
    }
}

closeSignModal(): void {
    this.showSignModal = false;
    if (this.pdfSrc) {
      URL.revokeObjectURL(this.pdfSrc);
    }
    this.pdfSrc = null;
    this.pdfBlob = null;
    this.selectedApplication = null;
    if (this.signaturePad) {
      this.signaturePad.clear();
      this.signaturePad = null;
    }
}
  downloadApplication(application: LoanApplication): void {
    this.snackBar.open('Download feature will be implemented soon', 'Close', {
      duration: 3000,
    });
  }

  reapply(application: LoanApplication): void {
    this.router.navigate(['/loan-simulation'], {
      state: { previousApplication: application },
    });
  }

  uploadAdditionalDocuments(application: LoanApplication): void {
    this.router.navigate(['/loan-application/documents'], {
      state: { applicationId: application.id },
    });
  }

  refreshApplications(): void {
    this.loadApplications();
    this.snackBar.open('Applications refreshed', 'Close', {
      duration: 2000,
      panelClass: ['success-snackbar'],
    });
  }

  getStatusProgress(application: LoanApplication): number {
    const statusProgress: Record<LoanApplication['status'], number> = {
      SUBMITTED: 25,
      UNDER_REVIEW: 50,
      ADDITIONAL_INFO_REQUIRED: 50,
      APPROVED: 75,
      SIGNED: 100,
      REJECTED: 100,
    };
    return statusProgress[application.status] || 0;
  }

  formatCurrency(amount: number | undefined): string {
    return amount != null
      ? new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
          minimumFractionDigits: 2,
        }).format(amount)
      : 'Not provided';
  }
}