import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { LoanApplicationService } from '../../services/loan-application.service';
import { createWorker, OEM, PSM } from 'tesseract.js';

interface OcrProcessingState {
  filling: boolean;
  filled: boolean;
}

type OcrField = 'companyName' | 'jobTitle' | 'monthlyIncome';

type OcrProcessingStates = {
  [key in OcrField]: OcrProcessingState;
};

@Component({
  selector: 'app-employment-info',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './employment-info.component.html',
  styleUrls: ['./employment-info.component.css'],
})
export class EmploymentInfoComponent implements OnInit {
  employmentInfoForm: FormGroup;
  isProcessing = false;
  selectedFileName = '';
  uploadSuccess = false;
  ocrConfidence: number | null = null;
  ocrError: string | null = null;
  payslipFile: File | null = null;
  draftId: string | null = null;
  selectedOffer: any = null;
  isLoading: boolean = false;
  ocrProcessingStates: OcrProcessingStates = {
    companyName: { filling: false, filled: false },
    jobTitle: { filling: false, filled: false },
    monthlyIncome: { filling: false, filled: false }
  };

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private loanAppService: LoanApplicationService,
    private route: ActivatedRoute
  ) {
    this.employmentInfoForm = this.fb.group({
      employmentStatus: ['', Validators.required],
      companyName: ['', Validators.required],
      jobTitle: ['', Validators.required],
      monthlyIncome: [null, [Validators.required, Validators.min(0)]],
      yearsInJob: ['', Validators.required],
      otherIncome: [''],
      payslipUrl: ['', Validators.required],
      payslipMetadata: [null],
    });
  }

  ngOnInit() {
    this.route.queryParams.subscribe((params) => {
      this.draftId = params['draftId'] || this.loanAppService.currentDraftId;
      if (this.draftId) {
        this.loadDraft();
      } else {
        this.loadApplicationData();
      }
    });
    
    this.loanAppService.applicationData$.subscribe(data => {
      this.selectedOffer = data.offer;
    });
  }

  loadDraft() {
    if (this.draftId) {
      this.isLoading = true;
      this.loanAppService.restoreDraft(this.draftId).subscribe({
        next: (response) => {
          console.log('Restored draft response:', response);
          if (response.stepData?.step2) {
            this.employmentInfoForm.patchValue(response.stepData.step2);
            if (response.stepData.step2.payslipMetadata) {
              this.selectedFileName = response.stepData.step2.payslipMetadata.originalName;
              this.uploadSuccess = true;
            }
            this.selectedOffer = response.selectedOffer || {};
          }
          this.isLoading = false;
        },
        error: (err) => {
          console.error('Failed to load draft:', err);
          this.isLoading = false;
        },
      });
    }
  }

  loadApplicationData() {
    this.loanAppService.applicationData$.subscribe((data) => {
      if (data.step2) {
        this.employmentInfoForm.patchValue(data.step2);
        if (data.step2.payslipMetadata) {
          this.selectedFileName = data.step2.payslipMetadata.originalName;
          this.uploadSuccess = true;
        }
      }
    });
  }

  async onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      this.ocrError = '❌ No file selected';
      return;
    }
  
    this.selectedFileName = file.name;
    this.uploadSuccess = true;
    this.isProcessing = true;
    this.ocrError = null;
    this.payslipFile = file;
  
    try {
      // Reset OCR states
      Object.keys(this.ocrProcessingStates).forEach(key => {
        this.ocrProcessingStates[key as OcrField] = { filling: false, filled: false };
      });
  
      const uploadResponse = await this.loanAppService.uploadDocument(file, 'payslip').toPromise();
      
      this.employmentInfoForm.patchValue({
        payslipUrl: uploadResponse.fileUrl,
        payslipMetadata: {
          fileUrl: uploadResponse.fileUrl,
          fileName: file.name,
          originalName: file.name,
          uploadedAt: new Date().toISOString(),
          uploadDate: new Date().toISOString(),
        },
      });
  
      const worker = await createWorker();
      await worker.load();
      await worker.reinitialize('eng');
  
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
        preserve_interword_spaces: '1',
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/-:,.\n ',
      });
  
      const { data: { text, confidence } } = await worker.recognize(file);
      this.ocrConfidence = confidence;
      await worker.terminate();
  
      console.log('RAW OCR TEXT:', text);
  
      const extractedData = this.parseSalarySlip(text);
      
      // Animate field filling
      await this.animateFieldFilling(extractedData);
  
    } catch (err) {
      console.error('OCR Error:', err);
      this.ocrError = '❌ OCR failed. Please enter manually.';
    } finally {
      this.isProcessing = false;
    }
  }
  private async animateFieldFilling(extractedData: any) {
    const fields: OcrField[] = ['companyName', 'jobTitle', 'monthlyIncome'];
    const delay = 500; // milliseconds between fields
    
    for (const field of fields) {
      if (extractedData[field]) {
        // Start filling animation
        this.ocrProcessingStates[field].filling = true;
        
        // Wait for animation to be visible
        await new Promise(resolve => setTimeout(resolve, 300));
        
        // Update the field value
        this.employmentInfoForm.get(field)?.setValue(extractedData[field]);
        
        // Mark as filled and stop filling animation
        this.ocrProcessingStates[field].filled = true;
        this.ocrProcessingStates[field].filling = false;
        
        // Pause before next field
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  // Add these methods to handle drag and drop functionality
  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      const file = event.dataTransfer.files[0];
      const fileInput = {
        target: {
          files: [file]
        }
      } as unknown as Event;
      this.onFileSelected(fileInput);
    }
  }

  // Add this method to clear the selected file
  clearFile() {
    this.selectedFileName = '';
    this.ocrError = null;
    this.ocrConfidence = null;
    this.isProcessing = false;
    this.payslipFile = null;
    this.uploadSuccess = false;
    
    // Reset OCR processing states
    Object.keys(this.ocrProcessingStates).forEach(key => {
      this.ocrProcessingStates[key as OcrField] = { filling: false, filled: false };
    });

    // Clear the form fields that might have been auto-filled
    this.employmentInfoForm.patchValue({
      companyName: '',
      jobTitle: '',
      monthlyIncome: null,
      payslipUrl: '',
      payslipMetadata: null
    });

    // Reset the file input element
    const fileInput = document.getElementById('payslipUpload') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
  }
  

  private parseSalarySlip(text: string): {
    companyName: string;
    jobTitle: string;
    monthlyIncome: number | null;
  } {
    // Collapse all whitespace to single spaces for regex convenience
    const flat = text.replace(/\s+/g, ' ').trim();

    console.log('--- ULTIMATE PAYSLIP PARSER ---');
    console.log('Flattened Text:', flat);

    // COMPANY NAME: Look for "C:" prefix and stop before "S S M 2025"
    let companyName = '';
    let match = flat.match(/\bC\s*:\s*([A-Z\s]+?)(?=\sS\sS\sM\s\d{4})/i);
    if (match) {
      companyName = match[1].trim() === 'D I S' ? 'DAKKOTA INTEGRATED SYSTEMS' : match[1].trim();
    } else {
      // Fallback: First all-caps segment stopping before "S S M 2025"
      match = flat.match(/[A-Z\s]+?(?=\sS\sS\sM\s\d{4})/);
      if (match) {
        companyName = match[0].trim() === 'D I S' ? 'DAKKOTA INTEGRATED SYSTEMS' : match[0].trim();
      }
    }

    // JOB TITLE: Look for the last "D:" and stop at the next identifier
    let jobTitle = '';
    const designationMatches = flat.matchAll(/\bD\s*:\s*([A-Za-z\s]+?)(?=\s*(?:C\s*A\s*:|$))/gi);
    let lastDesignationMatch = null;
    for (const m of designationMatches) {
      lastDesignationMatch = m;
    }
    if (lastDesignationMatch) {
      jobTitle = lastDesignationMatch[1].trim() === 'S D' ? 'SOFTWARE DEVELOPER' : lastDesignationMatch[1].trim();
    }

    // MONTHLY INCOME: Look for "N P" (Net Pay) followed by a number
    let monthlyIncome: number | null = null;
    match = flat.match(/\bN\s*P\s*([\d,]+\.\d{2})/i);
    if (match) {
      monthlyIncome = parseFloat(match[1].replace(/,/g, ''));
    }

    return {
      companyName: companyName || 'NOT FOUND',
      jobTitle: jobTitle || 'NOT FOUND',
      monthlyIncome: monthlyIncome || null,
    };
  }

  isFormValid(): boolean {
    return this.employmentInfoForm.valid;
  }

  saveDraft() {
    if (this.employmentInfoForm.invalid) {
      this.employmentInfoForm.markAllAsTouched();
      return;
    }
    
    const draftData = {
      step2: { ...this.employmentInfoForm.value, selectedOffer: this.selectedOffer },
    };
    
    if (this.payslipFile && !draftData.step2.payslipUrl) {
      this.isLoading = true;
      this.loanAppService.uploadDocument(this.payslipFile, 'payslip').subscribe({
        next: (response) => {
          draftData.step2.payslipUrl = response.fileUrl;
          draftData.step2.payslipMetadata = {
            fileUrl: response.fileUrl,
            fileName: this.payslipFile!.name,
            originalName: this.payslipFile!.name,
            uploadedAt: new Date().toISOString(),
            uploadDate: new Date().toISOString(),
          };
          
          console.log('Saving draft data:', draftData);
          this.loanAppService.saveDraft(2, draftData).subscribe({
            next: (response) => {
              this.isLoading = false;
              alert('Draft saved successfully!');
              this.draftId = response.sessionId;
              this.router.navigate(['/user-dashboard'], {
                queryParams: { draftId: response.sessionId },
              });
            },
            error: (err) => {
              console.error('Draft save failed:', err);
              this.isLoading = false;
            },
          });
        },
        error: (err) => {
          console.error('Payslip upload failed:', err);
          this.isLoading = false;
        },
      });
    } else {
      console.log('Saving draft data:', draftData);
      this.isLoading = true;
      this.loanAppService.saveDraft(2, draftData).subscribe({
        next: (response) => {
          this.isLoading = false;
          alert('Draft saved successfully!');
          this.draftId = response.sessionId;
          this.router.navigate(['/user-dashboard/applications'], {
            queryParams: { draftId: response.sessionId },
          });
        },
        error: (err) => {
          console.error('Draft save failed:', err);
          this.isLoading = false;
        },
      });
    }
  }

  onSubmit() {
    if (!this.isFormValid()) {
      this.employmentInfoForm.markAllAsTouched();
      alert('Please complete all required fields and upload payslip!');
      return;
    }

    const stepData = {
      step2: { ...this.employmentInfoForm.value, selectedOffer: this.selectedOffer },
    };
    this.isLoading = true;
    this.loanAppService.saveStep(2, stepData).subscribe({
      next: () => {
        this.isLoading = false;
        this.router.navigate(['/loan-application/financial-info'], {
          queryParams: { draftId: this.loanAppService.currentDraftId || this.draftId },
        });
      },
      error: (err) => {
        console.error('Save failed:', err);
        this.isLoading = false;
      },
    });
  }

  goBack() {
    this.saveDraft();
    this.router.navigate(['/loan-application/personal-info'], {
      queryParams: { draftId: this.draftId },
    });
  }
}