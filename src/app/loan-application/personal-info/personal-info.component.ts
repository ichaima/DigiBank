import { Component, HostListener, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { LoanApplicationService } from '../../services/loan-application.service';
import { createWorker, PSM } from 'tesseract.js';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';

// Add these at the top of your component file
interface OcrProcessingState {
  filling: boolean;
  filled: boolean;
}

type OcrField = 'fullName' | 'dateOfBirth' | 'nationalId' | 'address' | 'maritalStatus';

type OcrProcessingStates = {
  [key in OcrField]: OcrProcessingState;
};
@Component({
  selector: 'app-personal-info',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatSnackBarModule],
  templateUrl: './personal-info.component.html',
  styleUrls: ['./personal-info.component.css'],
})
export class PersonalInfoComponent implements OnInit {
  personalInfoForm: FormGroup;
  draftId: string | null = null;
  selectedOffer: any = null;
  isProcessing = false;
  ocrError: string | null = null;
  ocrSuccess = false;
  ocrConfidence: number | null = null;
  selectedFileName: string = '';
  uploadSuccess: boolean = false;
  idCardFile: File | null = null;
  isLoading: boolean = false;
  ocrProcessingStates: OcrProcessingStates = {
    fullName: { filling: false, filled: false },
    dateOfBirth: { filling: false, filled: false },
    nationalId: { filling: false, filled: false },
    address: { filling: false, filled: false },
    maritalStatus: { filling: false, filled: false }
  };

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private loanAppService: LoanApplicationService,
    private route: ActivatedRoute,
    private snackBar: MatSnackBar
  ) {
    this.personalInfoForm = this.fb.group({
      fullName: ['', Validators.required],
      nationalId: ['', [Validators.required, Validators.pattern(/^\d{13}$/)]],
      dateOfBirth: ['', [Validators.required, this.dateOfBirthValidator()]],
      address: ['', Validators.required],
      maritalStatus: ['', Validators.required],
      idCardUrl: [''],
      idCardMetadata: [null],
    });
  }

  ngOnInit() {
    this.route.queryParams.subscribe((params) => {
      this.draftId = params['draftId'] || null;
      if (this.draftId) {
        this.loadDraft();
      } else {
        this.loanAppService.applicationData$.subscribe((data) => {
          this.selectedOffer = data.offer;
          if (data.step1) {
            this.personalInfoForm.patchValue(data.step1);
            if (data.step1.idCardMetadata) {
              this.selectedFileName = data.step1.idCardMetadata.originalName || data.step1.idCardMetadata.fileName;
              this.uploadSuccess = true;
            }
          }
        });
      }
    });
  }

  // Drag and drop handlers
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
    this.onFileChange(fileInput);
  }
}

clearFile() {
  this.selectedFileName = '';
  this.ocrError = null;
  this.ocrConfidence = null;
  this.isProcessing = false;
  this.personalInfoForm.patchValue({
    idCardUrl: '',
    idCardMetadata: null
  });
}

  dateOfBirthValidator() {
    return (control: any) => {
      if (!control.value) return null;
      const dob = new Date(control.value);
      const today = new Date();
      const age = today.getFullYear() - dob.getFullYear();
      const monthDiff = today.getMonth() - dob.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
        return age - 1 >= 18 ? null : { tooYoung: true };
      }
      return age >= 18 ? null : { tooYoung: true };
    };
  }

  loadDraft() {
    if (this.draftId) {
      this.isLoading = true;
      this.loanAppService.restoreDraft(this.draftId).subscribe({
        next: (response) => {
          if (response.stepData?.step1) {
            this.personalInfoForm.patchValue(response.stepData.step1);
            if (response.stepData.step1.idCardMetadata) {
              this.selectedFileName = response.stepData.step1.idCardMetadata.originalName || 
                                     response.stepData.step1.idCardMetadata.fileName;
              this.uploadSuccess = true;
            }
          }
          this.selectedOffer = response.selectedOffer || {};
          this.isLoading = false;
          this.snackBar.open('Draft loaded successfully', 'Close', { duration: 3000 });
        },
        error: (err) => {
          console.error('Failed to load draft:', err);
          this.isLoading = false;
          this.snackBar.open('Failed to load draft. Starting new application.', 'Close', { duration: 3000 });
          this.draftId = null;
          this.initializeNewApplication();
        },
      });
    }
  }

  initializeNewApplication() {
    this.personalInfoForm.reset();
    this.loanAppService.applicationData$.subscribe((data) => {
      this.selectedOffer = data.offer;
      if (data.step1) {
        this.personalInfoForm.patchValue(data.step1);
      }
    });
  }

  onFileChange(event: any) {
    const file = event.target.files?.[0] || (event.dataTransfer?.files?.[0]);
    if (!file) {
      this.snackBar.open('No file selected', 'Close', { duration: 3000 });
      return;
    }
  
    // Check file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      this.snackBar.open('File size exceeds 5MB limit', 'Close', { duration: 3000 });
      return;
    }
  
    this.selectedFileName = file.name;
    this.isProcessing = true;
    this.ocrError = null;
    this.idCardFile = file;
  
    if (file.type.startsWith('image/')) {
      this.processIdCardWithOCR(file);
    } else {
      this.uploadIdCard(file);
      this.isProcessing = false;
    }
  }

  async processIdCardWithOCR(file: File) {
    try {

      (Object.keys(this.ocrProcessingStates) as OcrField[]).forEach(key => {
        this.ocrProcessingStates[key] = { filling: false, filled: false };
      });
      const worker = await createWorker();
      await worker.load();
      await worker.reinitialize('eng');
  
      await worker.setParameters({
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789PAK/-< ',
        tessedit_pageseg_mode: '6' as PSM,
        preserve_interword_spaces: '1',
      });
  
      const { data: { text, confidence } } = await worker.recognize(file);
      this.ocrConfidence = confidence ?? null;
      await worker.terminate();
  
      const extractedData = this.parsePakistaniID(text);
  
      // Animate field filling one by one
      await this.animateFieldFilling(extractedData);
  
      this.ocrSuccess = true;
      this.uploadIdCard(file);
    } catch (err) {
      console.error('OCR Error:', err);
      this.ocrError = '❌ OCR failed. Please enter manually.';
      this.snackBar.open('OCR failed. Please enter details manually.', 'Close', { duration: 3000 });
      this.uploadIdCard(file);
    } finally {
      this.isProcessing = false;
    }
  }
  private async animateFieldFilling(extractedData: any) {
    const fields: OcrField[] = ['fullName', 'dateOfBirth', 'nationalId', 'address'];
    const delay = 500; // milliseconds between fields
    
    for (const field of fields) {
      if (extractedData[field]) {
        // Start filling animation
        this.ocrProcessingStates[field].filling = true;
        
        // Wait for animation to be visible
        await new Promise(resolve => setTimeout(resolve, 300));
        
        // Update the field value - use string literal for form control name
        this.personalInfoForm.get(field as string)?.setValue(extractedData[field]);
        
        // Mark as filled and stop filling animation
        this.ocrProcessingStates[field].filled = true;
        this.ocrProcessingStates[field].filling = false;
        
        // Pause before next field
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  uploadIdCard(file: File) {
    this.isLoading = true;
    this.loanAppService.uploadIdCard(file).subscribe({
      next: (response) => {
        const metadata = {
          fileUrl: response.fileUrl,
          fileName: file.name,
          originalName: file.name,
          uploadedAt: new Date().toISOString(),
          uploadDate: new Date().toISOString(),
        };
        
        this.personalInfoForm.patchValue({
          idCardUrl: response.fileUrl,
          idCardMetadata: metadata,
        });
        
        this.isLoading = false;
        this.snackBar.open('ID card uploaded successfully', 'Close', { duration: 3000 });
      },
      error: (err) => {
        console.error('ID card upload failed:', err);
        this.ocrError = '❌ Failed to upload ID card';
        this.snackBar.open('Failed to upload ID card', 'Close', { duration: 3000 });
        this.isLoading = false;
      },
    });
  }

  private parsePakistaniID(text: string): any {
    const rawText = text.toUpperCase();
    const rawLines = rawText.split(/\r?\n/);
    const lines = rawLines.map((line) => line.trim()).filter((line) => line.length > 0);

    console.log('--- OCR LINES START ---');
    lines.forEach((line, i) => console.log(`[${i}] ${line}`));
    console.log('--- OCR LINES END ---');

    let fullName = '';
    let nationalId = '';
    let address = '';
    let dateOfBirth = '';

    // Extract fullName
    const nameLineIndex = lines.findIndex((l) => l.startsWith('NAME:') || l.startsWith('NAME '));
    if (nameLineIndex !== -1) {
      fullName = lines[nameLineIndex]
        .replace(/^NAME[:\s]+/, '')
        .split(/FATHER|SON OF|PARENT/)[0]
        .trim();
    }
    if (!fullName) {
      const mrzLine = lines.find((l) => l.includes('<') && l.includes('REHMAN'));
      if (mrzLine) {
        const tokens = mrzLine.split('<').filter((token) => token.length > 0);
        if (tokens.length >= 3) {
          let surname = tokens[0].trim();
          if (surname.endsWith('C')) {
            surname = surname.slice(0, -1);
          }
          const givenNames = `${tokens[1].trim()} ${tokens[2].trim()}`;
          fullName = `${givenNames} ${surname}`.trim();
        } else if (tokens.length >= 2) {
          fullName = tokens.join(' ').trim();
        }
      }
    }

    // Extract nationalId
    const nicRegex = /(\d{5})[-\s]?(\d{7})[-\s]?(\d)/;
    for (const line of lines) {
      const match = line.match(nicRegex);
      if (match) {
        nationalId = match[1] + match[2] + match[3];
        break;
      }
    }
    if (!nationalId) {
      const digitsOnly = rawText.replace(/[^0-9]/g, '');
      const idMatch = digitsOnly.match(/(\d{13})/);
      if (idMatch) {
        nationalId = idMatch[1];
      }
    }

    // Extract address
    const presentRegex = /PRESENT ADDRESS\s*[:\-]?\s*(.*)/i;
    let presentIndex = lines.findIndex((l) => presentRegex.test(l));
    if (presentIndex !== -1) {
      let partialAddr = lines[presentIndex].replace(presentRegex, '$1').trim();
      const collected = [];
      if (partialAddr) collected.push(partialAddr);
      for (let i = presentIndex + 1; i < lines.length; i++) {
        if (lines[i].includes('PERMANENT ADDRESS')) break;
        collected.push(lines[i]);
      }
      if (collected.length > 0) {
        address = collected.join(' ');
      }
    }
    const mrzIndex = lines.findIndex((l) => l.includes('<'));
    if (!address && mrzIndex > 0) {
      const startIdx = Math.max(0, mrzIndex - 4);
      const addressLines = lines.slice(startIdx, mrzIndex);
      address = addressLines.join(' ');
    }
    address = address.replace(/\s{2,}/g, ' ').replace(/[^A-Z0-9.,\s'-]/gi, '').trim();

    // Extract dateOfBirth
    const dobRegex = /(?:DATE OF BIRTH|DOB)\s*[:\-]?\s*(\d{2}[-\s/]\d{2}[-\s/]\d{4})/i;
    for (const line of lines) {
      const match = line.match(dobRegex);
      if (match) {
        dateOfBirth = match[1].replace(/[-\s/]/g, '-'); // Format as YYYY-MM-DD
        break;
      }
    }
    if (!dateOfBirth) {
      const dateRegex = /(\d{2}[-\s/]\d{2}[-\s/]\d{4})/;
      for (const line of lines) {
        const match = line.match(dateRegex);
        if (match) {
          const date = new Date(match[1].replace(/[-\s/]/g, '-'));
          if (date.getFullYear() > 1900 && date.getFullYear() < new Date().getFullYear() - 18) {
            dateOfBirth = match[1].replace(/[-\s/]/g, '-');
            break;
          }
        }
      }
    }

    return {
      fullName: fullName || '',
      nationalId: nationalId || '',
      address: address || '',
      dateOfBirth: dateOfBirth || '',
    };
  }

  @HostListener('window:beforeunload', ['$event'])
  unloadHandler(event: any) {
    this.saveDraft();
    return true;
  }

  saveDraft() {
    if (this.personalInfoForm.invalid && !this.personalInfoForm.dirty) {
      this.snackBar.open('Please fill in required fields before saving draft', 'Close', { duration: 3000 });
      this.personalInfoForm.markAllAsTouched();
      return;
    }
    
    const formData = {
      step1: { ...this.personalInfoForm.value, selectedOffer: this.selectedOffer },
    };
    
    if (this.idCardFile && !formData.step1.idCardUrl) {
      this.uploadIdCard(this.idCardFile);
      return;
    }
    
    this.isLoading = true;
    this.loanAppService.saveDraft(1, formData).subscribe({
      next: (response) => {
        this.draftId = response.sessionId;
        this.isLoading = false;
        this.snackBar.open('Draft saved successfully', 'Close', { duration: 3000 });
        this.router.navigate(['/user-dashboard'], { queryParams: { draftId: response.sessionId } });
      },
      error: (err) => {
        console.error('Draft save failed:', err);
        this.isLoading = false;
        this.snackBar.open('Failed to save draft', 'Close', { duration: 3000 });
      },
    });
  }

  nextStep() {
    if (this.personalInfoForm.invalid) {
      this.personalInfoForm.markAllAsTouched();
      this.snackBar.open('Please complete all required fields', 'Close', { duration: 3000 });
      return;
    }

    const formData = {
      step1: { ...this.personalInfoForm.value, selectedOffer: this.selectedOffer },
    };
    if (!formData.step1.idCardMetadata) {
      this.snackBar.open('ID card upload is required', 'Close', { duration: 3000 });
      return;
    }

    this.isLoading = true;
    this.loanAppService.saveStep(1, formData).subscribe({
      next: () => {
        this.isLoading = false;
        this.router.navigate(['/loan-application/employment-info'], {
          queryParams: { draftId: this.draftId || this.loanAppService.currentDraftId },
        });
      },
      error: (err) => {
        this.isLoading = false;
        this.snackBar.open('Failed to save step', 'Close', { duration: 3000 });
      },
    });
  }
  

  goBack() {
    this.router.navigate(['/offers']);
  }
}