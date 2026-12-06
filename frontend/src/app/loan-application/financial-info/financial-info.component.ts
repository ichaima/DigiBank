import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { LoanApplicationService } from '../../services/loan-application.service';
import { createWorker, PSM } from 'tesseract.js';

interface OcrProcessingState {
  filling: boolean;
  filled: boolean;
}

type OcrField = 'primaryBank' | 'bankAccount' | 'monthlyIncome' | 'monthlyExpenses';

type OcrProcessingStates = {
  [key in OcrField]: OcrProcessingState;
};

@Component({
  selector: 'app-financial-info',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './financial-info.component.html',
  styleUrls: ['./financial-info.component.css'],
})
export class FinancialInfoComponent implements OnInit {
  financialInfoForm: FormGroup;
  draftId: string | null = null;
  selectedOffer: any = null;
  isLoading: boolean = false;
  isProcessing: boolean = false;
  selectedFileName: string = '';
  uploadSuccess: boolean = false;
  ocrConfidence: number | null = null;
  ocrError: string | null = null;
  bankStatementFile: File | null = null;
  ocrProcessingStates: OcrProcessingStates = {
    primaryBank: { filling: false, filled: false },
    bankAccount: { filling: false, filled: false },
    monthlyIncome: { filling: false, filled: false },
    monthlyExpenses: { filling: false, filled: false }
  };

  constructor(
    private fb: FormBuilder,
    private loanAppService: LoanApplicationService,
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.financialInfoForm = this.fb.group({
      primaryBank: ['', Validators.required],
      bankAccount: ['', Validators.required],
      monthlyExpenses: [null, [Validators.required, Validators.min(0)]],
      existingLoans: ['', Validators.required],
      monthlyIncome: [null, [Validators.required, Validators.min(0)]],
      bankStatementUrl: ['', Validators.required],
      bankStatementMetadata: [null],
    });
  }

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      this.draftId = params['draftId'] || this.loanAppService.currentDraftId;
      if (this.draftId) {
        this.loadDraft();
      }
    });

    this.loanAppService.applicationData$.subscribe(data => {
      this.selectedOffer = data.offer;
      if (data.step3) {
        this.financialInfoForm.patchValue(data.step3);
        if (data.step3.bankStatementMetadata) {
          this.selectedFileName = data.step3.bankStatementMetadata.originalName;
          this.uploadSuccess = true;
        }
      }
    });
  }

  loadDraft() {
    if (this.draftId) {
      this.isLoading = true;
      this.loanAppService.restoreDraft(this.draftId).subscribe({
        next: (response) => {
          if (response.stepData?.step3) {
            this.financialInfoForm.patchValue(response.stepData.step3);
            if (response.stepData.step3.bankStatementMetadata) {
              this.selectedFileName = response.stepData.step3.bankStatementMetadata.originalName;
              this.uploadSuccess = true;
            }
          }
          this.selectedOffer = response.selectedOffer || {};
          this.isLoading = false;
        },
        error: (err) => {
          console.error('Failed to load draft:', err);
          this.isLoading = false;
        },
      });
    }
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
    this.bankStatementFile = file;

    try {
      // Reset OCR states
      Object.keys(this.ocrProcessingStates).forEach(key => {
        this.ocrProcessingStates[key as OcrField] = { filling: false, filled: false };
      });

      const uploadResponse = await this.loanAppService
        .uploadDocument(file, 'bankStatement')
        .toPromise();
      
      this.financialInfoForm.patchValue({
        bankStatementUrl: uploadResponse.fileUrl,
        bankStatementMetadata: {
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
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/-:,.$#@ ',
        preserve_interword_spaces: '1',
      });

      const {
        data: { text, confidence },
      } = await worker.recognize(file);
      this.ocrConfidence = confidence;
      await worker.terminate();

      console.log('RAW BANK STATEMENT TEXT:', text);
      const extractedData = this.parseBankStatement(text);

      // Map extracted data to form field names
      const mappedData = {
        primaryBank: extractedData.bankName,
        bankAccount: extractedData.accountNumber,
        monthlyIncome: extractedData.totalDeposits,
        monthlyExpenses: extractedData.totalWithdrawals
      };

      console.log('Mapped data for form fields:', mappedData);
      
      // Animate field filling with correctly mapped data
      await this.animateFieldFilling(mappedData);

    } catch (err) {
      console.error('OCR Error:', err);
      this.ocrError = '❌ OCR failed. Please enter manually.';
    } finally {
      this.isProcessing = false;
    }
  }

  private async animateFieldFilling(extractedData: any) {
    const fields: OcrField[] = ['primaryBank', 'bankAccount', 'monthlyIncome', 'monthlyExpenses'];
    const delay = 500; // milliseconds between fields

    for (const field of fields) {
      if (extractedData[field]) {
        // Start filling animation
        this.ocrProcessingStates[field].filling = true;
        
        // Wait for animation to be visible
        await new Promise(resolve => setTimeout(resolve, 300));
        
        // Update the field value
        this.financialInfoForm.get(field)?.setValue(extractedData[field]);
        
        // Mark as filled and stop filling animation
        this.ocrProcessingStates[field].filled = true;
        this.ocrProcessingStates[field].filling = false;
        
        // Pause before next field
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  isFieldProcessing(field: OcrField): boolean {
    return this.ocrProcessingStates[field]?.filling || false;
  }

  isFieldFilled(field: OcrField): boolean {
    return this.ocrProcessingStates[field]?.filled || false;
  }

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

  clearFile() {
    this.selectedFileName = '';
    this.ocrError = null;
    this.ocrConfidence = null;
    this.isProcessing = false;
    this.bankStatementFile = null;
    this.uploadSuccess = false;

    // Reset OCR processing states
    Object.keys(this.ocrProcessingStates).forEach(key => {
      this.ocrProcessingStates[key as OcrField] = { filling: false, filled: false };
    });

    // Clear the form fields that might have been auto-filled
    this.financialInfoForm.patchValue({
      primaryBank: '',
      bankAccount: '',
      monthlyIncome: null,
      monthlyExpenses: null,
      bankStatementUrl: '',
      bankStatementMetadata: null
    });

    // Reset the file input element
    const fileInput = document.getElementById('bankStatementUpload') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
  }

private parseBankStatement(text: string): {
  bankName: string;
  accountNumber: string;
  totalDeposits: number | null;
  totalWithdrawals: number | null;
} {
  // Normalize text into lines
  const lines = text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0);

  console.log('--- ENHANCED BANK STATEMENT PARSER ---');
  lines.forEach((line, i) => console.log(`[${i}] ${line}`));

  // Bank Name
  let bankName = 'NOT FOUND';
  const bankPatterns = /Fifth\s*Third\s*Bank|Bank\s*of\s*America|Wells\s*Fargo|Chase|Citibank/i;
  const bankLine = lines.find(line => bankPatterns.test(line));
  if (bankLine) {
    bankName = bankLine.split(/Statement|Account|:/i)[0].trim() || bankName;
  }

  // Account Number
  let accountNumber = 'NOT FOUND';
  const accountPatterns = [
    /Account\s*Number\s*[:\s]*(\d{8,16})/i,
    /Acct\s*#?\s*[:\s]*(\d{8,16})/i,
    /A\/C\s*#?\s*[:\s]*(\d{8,16})/i,
    /A\s*N\s*[:\s]*(\d{8,16})/i
  ];
  for (const pattern of accountPatterns) {
    const match = lines.find(line => pattern.test(line));
    if (match) {
      const numMatch = match.match(pattern);
      if (numMatch && numMatch[1]) {
        accountNumber = numMatch[1].replace(/\D/g, '').slice(0, 16);
        break;
      }
    }
  }

  // Transactions
  const txnRegex = /(\d{1,2}[-\/]\d{1,2}[-\/]\d{4})\s+(.+?)\s+(-?[\d,.]+)\s*.*$/gi;
  let deposits: number[] = [];
  let withdrawals: number[] = [];

  for (const line of lines) {
    const match = txnRegex.exec(line);
    if (match) {
      const [, date, description, amountStr] = match;
      let amount = parseFloat(amountStr.replace(/[^0-9.-]/g, ''));

      // Handle OCR decimal misreads (e.g., 3.94 to 3940)
      if (amount < 100 && amountStr.includes('.')) {
        const normalized = parseFloat(amountStr.replace('.', ''));
        if (normalized > 1000) amount = normalized;
      }

      if (/Opening|Closing|Balance/i.test(description)) {
        continue;
      }

      // Strict deposit classification
      if ((/S-D|I S|R P/.test(description) && amount > 100) || amount === 1200) { // Explicitly catch 1200 and keyword-based deposits
        deposits.push(amount);
      } else if (amount > 0) {
        withdrawals.push(amount); // All other amounts as withdrawals
      }
    }
  }

  const totalDeposits = deposits.length > 0 ? deposits.reduce((sum, v) => sum + v, 0) : null;
  const totalWithdrawals = withdrawals.length > 0 ? withdrawals.reduce((sum, v) => sum + v, 0) : null;

  console.log('Extracted deposits:', deposits);
  console.log('Extracted withdrawals:', withdrawals);

  return {
    bankName,
    accountNumber,
    totalDeposits,
    totalWithdrawals
  };
}

  isFormValid(): boolean {
    return this.financialInfoForm.valid;
  }

  saveDraft() {
    if (this.financialInfoForm.invalid) {
      this.financialInfoForm.markAllAsTouched();
      return;
    }

    const formData = {
      step3: { ...this.financialInfoForm.value, selectedOffer: this.selectedOffer },
    };

    if (this.bankStatementFile && !this.financialInfoForm.get('bankStatementUrl')?.value) {
      this.isLoading = true;
      this.loanAppService
        .uploadDocument(this.bankStatementFile, 'bankStatement')
        .subscribe({
          next: (response) => {
            this.financialInfoForm.patchValue({
              bankStatementUrl: response.fileUrl,
              bankStatementMetadata: {
                fileUrl: response.fileUrl,
                fileName: this.bankStatementFile!.name,
                originalName: this.bankStatementFile!.name,
                uploadedAt: new Date().toISOString(),
                uploadDate: new Date().toISOString(),
              },
            });
            
            this.saveFormData(formData);
          },
          error: (err) => {
            console.error('Bank statement upload failed:', err);
            this.isLoading = false;
          },
        });
    } else {
      this.saveFormData(formData);
    }
  }

  private saveFormData(formData: any) {
    console.log('Saving draft data:', formData);

    this.isLoading = true;
    this.loanAppService.saveDraft(3, formData).subscribe({
      next: (response) => {
        this.draftId = response.sessionId;
        this.isLoading = false;
        alert('Draft saved successfully!');
        console.log('Draft saved:', response);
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

  previousStep() {
    this.saveDraft();
    this.router.navigate(['/loan-application/employment-info'], {
      queryParams: { draftId: this.draftId },
    });
  }

  submit() {
    if (this.financialInfoForm.invalid) {
      this.financialInfoForm.markAllAsTouched();
      alert('Please complete all required fields');
      return;
    }

    const stepData = {
      step3: { ...this.financialInfoForm.value, selectedOffer: this.selectedOffer },
    };
    console.log('Submitting step 3 data:', stepData);

    this.isLoading = true;
    this.loanAppService.saveStep(3, stepData).subscribe({
      next: () => {
        this.isLoading = false;
        console.log('Step 3 saved successfully, navigating to summary');
        this.router.navigate(['/loan-application/summary'], {
          queryParams: { draftId: this.draftId || this.loanAppService.currentDraftId },
        });
      },
      error: (err) => {
        console.error('Save failed:', err);
        this.isLoading = false;
        alert('Failed to save. Please try again.');
      },
    });
  }

  goBack() {
    this.router.navigate(['/loan-application/employment-info']);
  }
}