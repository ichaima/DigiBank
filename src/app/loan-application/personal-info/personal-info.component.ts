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
  selectedFileName = '';
  uploadSuccess = false;
  idCardFile: File | null = null;
  isLoading = false;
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
      nationalId: ['', [Validators.required, Validators.pattern(/^\d{12}$/)]], // Michigan license: 12 digits
      dateOfBirth: ['', [Validators.required, this.dateOfBirthValidator()]],
      address: ['', Validators.required],
      maritalStatus: ['', Validators.required],
      idCardUrl: [''],
      idCardMetadata: [null],
    });
  }

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      this.draftId = params['draftId'] || null;
      if (this.draftId) this.loadDraft();
      else this.loanAppService.applicationData$.subscribe(data => {
        this.selectedOffer = data.offer;
        if (data.step1) {
          this.personalInfoForm.patchValue(data.step1);
          if (data.step1.idCardMetadata) {
            this.selectedFileName =
              data.step1.idCardMetadata.originalName || data.step1.idCardMetadata.fileName;
            this.uploadSuccess = true;
          }
        }
      });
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
    this.personalInfoForm.patchValue({ idCardUrl: '', idCardMetadata: null });
  }

  dateOfBirthValidator() {
    return (control: any) => {
      if (!control.value) return null;
      const dob = new Date(control.value);
      const today = new Date();
      let age = today.getFullYear() - dob.getFullYear();
      const m = today.getMonth() - dob.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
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
    this.loanAppService.applicationData$.subscribe(data => {
      this.selectedOffer = data.offer;
      if (data.step1) {
        this.personalInfoForm.patchValue(data.step1);
      }
    });
  }

  onFileChange(event: any) {
    const file = event.target.files?.[0] || event.dataTransfer?.files?.[0];
    if (!file) {
      this.snackBar.open('No file selected', 'Close', { duration: 3000 });
      return;
    }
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
    return;
  }

  private async processIdCardWithOCR(file: File) {
    try {
      (Object.keys(this.ocrProcessingStates) as OcrField[])
        .forEach(k => this.ocrProcessingStates[k] = { filling: false, filled: false });

      const worker = await createWorker();
      await worker.load();
      await worker.reinitialize('eng');

      await worker.setParameters({
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-/,.: ',
        tessedit_pageseg_mode: '1' as PSM, // Kept as '1' for improved segmentation
        preserve_interword_spaces: '1',
      });

      const { data: { text, confidence } } = await worker.recognize(file);
      this.ocrConfidence = confidence ?? null;
      await worker.terminate();

      const extracted = this.parseUSLicense(text);
      await this.animateFieldFilling(extracted);

      this.ocrSuccess = true;
      this.uploadIdCard(file);
    } catch (err) {
      console.error(err);
      this.ocrError = '❌ OCR failed. Please enter manually.';
      this.snackBar.open('OCR failed. Please enter details manually.', 'Close', { duration: 3000 });
      this.uploadIdCard(file);
    } finally {
      this.isProcessing = false;
    }
  }

  private async animateFieldFilling(extracted: any) {
    const fields: OcrField[] = ['fullName', 'dateOfBirth', 'nationalId', 'address'];
    const delay = 500;
    for (const f of fields) {
      if (extracted[f]) {
        this.ocrProcessingStates[f].filling = true;
        await new Promise(r => setTimeout(r, 300));
        this.personalInfoForm.get(f)?.setValue(extracted[f]);
        this.ocrProcessingStates[f].filled = true;
        this.ocrProcessingStates[f].filling = false;
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }

  private parseUSLicense(text: string) {
    const raw = text.toUpperCase();
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(l => !!l);

    console.log('--- OCR LINES START ---');
    lines.forEach((line, i) => console.log(`[${i}] ${line}`));
    console.log('--- OCR LINES END ---');

    let fullName = '';
    let nationalId = '';
    let address = '';
    let dateOfBirth = '';

    // Extract fullName (e.g., "ANNE WATERHOUSE")
    const nameCandidates = lines.filter(l => /^[A-Z]+(?:\s+[A-Z]+){1,2}$/.test(l) && !l.includes('DRIVER'));
    if (nameCandidates.length > 0) {
      fullName = nameCandidates[0].trim();
    }

    // Extract dateOfBirth (e.g., "05-01-1977")
    const today = new Date();
    for (const l of lines) {
      const dobMatch = l.match(/(\d{2})[\/-](\d{2})[\/-](\d{4})/); // Handle both / and -
      if (dobMatch) {
        const year = +dobMatch[3];
        const month = +dobMatch[1] - 1; // JS months are 0-based
        const day = +dobMatch[2];
        const dt = new Date(year, month, day);
        let age = today.getFullYear() - year;
        if (today.getMonth() < month || (today.getMonth() === month && today.getDate() < day)) age--;
        if (age >= 18 && year > 1900 && year < today.getFullYear()) {
          dateOfBirth = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          break;
        }
      }
    }

    // Extract nationalId (e.g., "D 616 067 108 334")
    const licRegex = /\bD\s*(\d{3}\s*\d{3}\s*\d{3}\s*\d{3})\b/;
    for (const l of lines) {
      const match = l.match(licRegex);
      if (match) {
        nationalId = match[1].replace(/\s+/g, ''); // Remove spaces, e.g., "616067108334"
        break;
      }
    }

    // Extract address (e.g., "123 NORTH STATE ST. LANSING, MI 48918-0000")
    let addressLines: string[] = [];
    const addrStartIdx = lines.findIndex(l => /^\d+\s+[A-Z]/.test(l) && !l.includes('ANNE'));
    if (addrStartIdx >= 0) {
      addressLines.push(lines[addrStartIdx]);
      if (addrStartIdx + 1 < lines.length && lines[addrStartIdx + 1].match(/,\s*[A-Z]{2}\s*\d{5}/)) {
        addressLines.push(lines[addrStartIdx + 1].replace(/^[A-Z]\s+\d+\.\s+/, '').replace(/\s+\d+$/, '').trim());
      }
      address = addressLines.join(' ').replace(/\s{2,}/g, ' ').trim();
    }

    return { fullName, nationalId, address, dateOfBirth };
  }

  uploadIdCard(file: File) {
    this.isLoading = true;
    this.loanAppService.uploadIdCard(file).subscribe({
      next: resp => {
        const meta = {
          fileUrl: resp.fileUrl,
          fileName: file.name,
          originalName: file.name,
          uploadedAt: new Date().toISOString(),
          uploadDate: new Date().toISOString(),
        };
        this.personalInfoForm.patchValue({ idCardUrl: resp.fileUrl, idCardMetadata: meta });
        this.isLoading = false;
        this.snackBar.open('ID card uploaded successfully', 'Close', { duration: 3000 });
      },
      error: err => {
        console.error(err);
        this.ocrError = '❌ Failed to upload ID card';
        this.snackBar.open('Failed to upload ID card', 'Close', { duration: 3000 });
        this.isLoading = false;
      }
    });
  }

  @HostListener('window:beforeunload', ['$event'])
  unloadHandler() { this.saveDraft(); return true; }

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
        this.router.navigate(['/user-dashboard/applications'], { queryParams: { draftId: response.sessionId } });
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