import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { LoanApplicationService } from '../../services/loan-application.service';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
import { CommonModule } from '@angular/common';
import { forkJoin, take } from 'rxjs';
import { MatIconModule } from '@angular/material/icon'; // ✅ import it
import { DocumentPreviewComponent } from '../document-preview/document-preview.component';
import { MatDialog } from '@angular/material/dialog';



interface Document {
  type: string;
  name: string;
  url: SafeUrl | string;
  thumbnail?: SafeUrl | string;
  extension?: string; // ✅ Add this line
  rawFile?: any;      // ✅ And this one, if you're attaching the full file

}

@Component({
  selector: 'app-summary',
  standalone: true, // Add this
  imports: [CommonModule, FormsModule, RouterModule,MatIconModule],
  templateUrl: './summary.component.html',
  styleUrls: ['./summary.component.css']
})
export class SummaryComponent implements OnInit {
  // Data from all steps
  simulationData: any;
  personalInfo: any;
  employmentInfo: any;
  financialInfo: any;
  
  // Enhanced document handling
  uploadedDocuments: Document[] = [];
  agreeToTerms: boolean = false;
  isLoading: boolean = true;

  constructor(
    public router: Router,
    private loanAppService: LoanApplicationService,
    private dialog: MatDialog,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit() {
    console.log('Initializing summary component');
    
    this.loanAppService.loadLoanContext().pipe(
      take(1)
    ).subscribe({
      next: (context) => {
        console.log('Loan context from backend:', context);
        if (context) {
          this.simulationData = {
            ...context.loanSimulation,
            selectedOffer: context.selectedOffer
          };
          console.log('Updated simulationData:', this.simulationData);
        }
        this.loadApplicationData();
      },
      error: (err) => {
        console.error('Error loading loan context:', err);
        this.loadApplicationData();
      }
    });
  }
  
  private loadApplicationData() {
    forkJoin([
      this.loanAppService.loadLoanContext(),
      this.loanAppService.applicationData$.pipe(take(1)),
      this.loanAppService.getDocumentUrls(this.loanAppService.currentUserId)
    ]).subscribe({
      next: ([context, localData, documents]) => {
        // Parse the offer if it's a string
        let parsedOffer = {};
        if (context?.selectedOffer) {
          try {
            parsedOffer = typeof context.selectedOffer === 'string' 
              ? JSON.parse(context.selectedOffer)
              : context.selectedOffer;
          } catch (e) {
            console.error('Error parsing offer:', e);
          }
        }
  
        this.simulationData = {
          loanSimulation: context?.loanSimulation || {},
          selectedOffer: parsedOffer
        };
  
        this.personalInfo = localData.step1 || {};
        this.employmentInfo = localData.step2 || {};
        this.financialInfo = localData.step3 || {};
  
        this.processDocuments();
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading application data:', err);
        this.isLoading = false;
      }
    });
  }
  private processDocuments() {
    this.uploadedDocuments = [];
    
    const documentDefinitions = [
      { 
        type: 'ID Card',
        file: this.personalInfo?.idCardImage,
        defaultExt: 'png'
      },
      { 
        type: 'Payslip',
        file: this.employmentInfo?.payslipFile,
        defaultExt: 'pdf'
      },
      { 
        type: 'Bank Statement',
        file: this.financialInfo?.bankStatementFile,
        defaultExt: 'pdf'
      }
    ];
  
    documentDefinitions.forEach(doc => {
      if (!doc?.file) return;
  
      // Handle both File objects and backend responses
      let fileUrl: string | SafeUrl;
      let fileName: string;
      let fileExt: string;
  
      if (doc.file instanceof File) {
        // Client-side File object
        fileUrl = URL.createObjectURL(doc.file);
        fileName = doc.file.name;
        fileExt = fileName.split('.').pop()?.toLowerCase() || doc.defaultExt;
      } else {
        // Backend response
        fileUrl = doc.file.url || '';
        fileName = doc.file.originalName || `${doc.type.replace(' ', '_')}.${doc.defaultExt}`;
        fileExt = fileName.split('.').pop()?.toLowerCase() || doc.defaultExt;
      }
  
      if (fileUrl) {
        this.uploadedDocuments.push({
          type: doc.type,
          name: fileName,
          url: typeof fileUrl === 'string' 
            ? this.sanitizer.bypassSecurityTrustUrl(fileUrl)
            : fileUrl,
          extension: fileExt,
          rawFile: doc.file instanceof File ? doc.file : null
        });
      }
    });
  
    console.log('Processed documents:', this.uploadedDocuments);
  }
  
  private addDocument(doc: Document) {
    this.uploadedDocuments.push({
      ...doc,
      thumbnail: `assets/icons/${doc.type.toLowerCase().replace(/\s+/g, '-')}-icon.png`
      
    });
  }
  

  private getSafeUrl(url: string): SafeUrl {
    return url ? this.sanitizer.bypassSecurityTrustUrl(url) : '#';
  }

  get loanDetails() {
    if (!this.simulationData) {
      return {
        amount: null,
        interestRate: null,
        term: null
      };
    }
  
    // Parse the offer if it's a string
    let offer = this.simulationData.selectedOffer;
    if (typeof offer === 'string') {
      try {
        offer = JSON.parse(offer);
      } catch (e) {
        console.error('Failed to parse offer:', e);
        offer = {};
      }
    }
  
    console.log('Parsed offer:', offer);
  
    return {
      amount: offer?.loanAmount || null,
      interestRate: offer?.interestRate || null,
      term: offer?.repaymentPeriod || null
    };
  }

  get formattedIncome() {
    return this.employmentInfo?.monthlyIncome ?
      new Intl.NumberFormat('en-TN', {
        style: 'currency',
        currency: 'TND',
        minimumFractionDigits: 3
      }).format(this.employmentInfo.monthlyIncome) : 'Not provided';
  }

onSubmit() {
  if (!this.agreeToTerms || this.isLoading) return;

  this.isLoading = true;
  this.loanAppService.submitApplication().subscribe({
    next: (response: any) => {
      const applicationId = response.data?.id || response.applicationId || response.id;
      
      // Prepare the complete data package with ALL necessary fields
      const submissionData = {
        personal: {
          fullName: this.personalInfo?.fullName,
          ...this.personalInfo
        },
        loan: {
          amount: this.simulationData?.selectedOffer?.loanAmount || 
                 this.loanDetails?.amount,
          interestRate: this.loanDetails?.interestRate,
          term: this.loanDetails?.term,
          // Include the complete offer details if available
          ...(this.simulationData?.selectedOffer || {})
        },
        employment: { ...this.employmentInfo },
        financial: { ...this.financialInfo },
        documents: this.uploadedDocuments
      };

      console.log('Final submission data being sent:', submissionData);

      this.router.navigate(['/loan-application/submission'], {
        state: { 
          applicationData: submissionData,
          applicationId: applicationId
        }
      });
    },
    error: (err) => {
      console.error('Submission error:', err);
      this.isLoading = false;
      alert(err.message || 'Submission failed. Please try again.');
    }
  });
}
  

  private getSummaryData() {
    return {
      simulation: this.simulationData,
      personal: this.personalInfo,
      employment: this.employmentInfo,
      financial: this.financialInfo,
      documents: this.uploadedDocuments,
      loanDetails: this.loanDetails
    };
  }

  goBackToEdit() {
    this.router.navigate(['/loan-application/financial-info']);
  }

  previewDocument(doc: any) {
    if (!doc?.url) {
      console.error('No document URL available for preview');
      alert('Document preview is not available yet');
      return;
    }
  
    try {
      const extension = doc.extension?.toLowerCase();
  
      // Convert SafeUrl to string using DomSanitizer only if needed
      let urlToUse: string;
      if (doc.url instanceof Object && 'changingThisBreaksApplicationSecurity' in doc.url) {
        // This is NOT safe officially, but used as workaround if DomSanitizer output was used incorrectly
        urlToUse = (doc.url as any).changingThisBreaksApplicationSecurity;
      } else {
        urlToUse = doc.url;
      }
  
      if (['jpg', 'jpeg', 'png', 'gif'].includes(extension)) {
        const a = document.createElement('a');
        a.href = urlToUse;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => document.body.removeChild(a), 100);
      } else if (extension === 'pdf') {
        window.open(urlToUse, '_blank', 'noopener,noreferrer');
      } else {
        this.dialog.open(DocumentPreviewComponent, {
          data: {
            title: doc.type,
            url: urlToUse,
            type: extension
          },
          width: '80vw',
          height: '80vh'
        });
      }
    } catch (error) {
      console.error('Error previewing document:', error);
      alert('Could not open document. Please try again later.');
    }
  }

  
 }