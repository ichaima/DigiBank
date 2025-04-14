import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
import { CommonModule } from '@angular/common';
import { LoanApplicationService } from '../../services/loan-application.service';
import { createWorker, PSM } from 'tesseract.js';

@Component({
  selector: 'app-financial-info',
  imports: [FormsModule,CommonModule, RouterModule],
  templateUrl: './financial-info.component.html',
  styleUrls: ['./financial-info.component.css']
})
export class FinancialInfoComponent implements OnInit {
  formData = {
    primaryBank: '',
    bankAccount: '',
    monthlyExpenses: null as number | null,
    existingLoans: '',
    otherLiabilities: '',
    monthlyIncome: null as number | null,
    bankStatementFile: null as File | null
  };



  // OCR State
  isProcessing = false;
  selectedFileName = '';
  uploadSuccess = false;
  ocrConfidence: number | null = null;
  ocrError: string | null = null;

  constructor(
    private router: Router,
    private loanAppService: LoanApplicationService
  ) {}

  ngOnInit() {
    this.loanAppService.applicationData$.subscribe((data) => {
      if (data.step3) {
        this.formData = { ...this.formData, ...data.step3 };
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
    this.formData.bankStatementFile = file;

    try {
      // Optional: Upload file to backend if needed.
      await this.loanAppService.uploadDocument(file, 'bank-statement').toPromise();

      // Initialize and configure the OCR worker.
      const worker = await createWorker();
      await worker.load();
      await worker.reinitialize('eng');

      await worker.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/-:,.$#@ ',
        preserve_interword_spaces: '1'
      });

      const { data: { text, confidence } } = await worker.recognize(file);
      this.ocrConfidence = confidence;
      await worker.terminate();

      console.log('RAW BANK STATEMENT TEXT:', text);
      const extractedData = this.parseBankStatement(text);
      
      this.formData = {
        ...this.formData,
        primaryBank: extractedData.bankName || this.formData.primaryBank,
        bankAccount: extractedData.accountNumber || this.formData.bankAccount,
        monthlyIncome: extractedData.totalDeposits || this.formData.monthlyIncome,
        monthlyExpenses: extractedData.totalWithdrawals || this.formData.monthlyExpenses
      };

    } catch (err) {
      console.error('OCR Error:', err);
      this.ocrError = '❌ OCR failed. Please enter manually.';
    } finally {
      this.isProcessing = false;
    }
  }

  private parseBankStatement(text: string): {
    bankName: string;
    accountNumber: string;
    totalDeposits: number | null;
    totalWithdrawals: number | null;
  } {
    // --- Step 1: Basic Cleaning ---
    // Force a newline before every date (MM-DD-YYYY) to help separate transactions.
    let processedText = text.replace(/(\d{2}-\d{2}-\d{4})/g, '\n$1');

    // Clean extra spaces, fix unwanted spaces between numbers, and remove noise characters.
    processedText = processedText
      .replace(/\s{2,}/g, ' ')
      .replace(/(\d)\s(\d)/g, '$1$2')
      .replace(/[|_]/g, ' ')
      .replace(/([A-Z])(\d)/g, '$1 $2');

    // Split the text into lines.
    const lines = processedText
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 3);

    console.log('--- ENHANCED BANK STATEMENT PARSER ---');
    lines.forEach((line, i) => console.log(`[${i}] ${line}`));

    // --- Step 2: Extract Bank Name ---
    let bankName = '';
    // Use an expanded regex to cover possible bank name parts.
    const bankRegex = /CreditWize|CWZ|META|Bank|Financial|Trust|Division of CreditWize Bank/i;
    const bankLineIndex = lines.findIndex(line => bankRegex.test(line));
    if (bankLineIndex >= 0) {
      // Take candidate from the matching line (before common delimiters).
      let candidate = lines[bankLineIndex].split(/Statement|Acct|Account|Number|:/i)[0].trim();
      candidate = candidate.replace(/\s+/g, ' ');
      let tokens = candidate.split(' ').filter(token => token.length > 1);
      if (tokens.length === 0) {
         tokens = candidate.split(' ');
      }
      // If only one token exists, attempt to use the next line for added context.
      if (tokens.length === 1 && bankLineIndex + 1 < lines.length) {
         let nextLine = lines[bankLineIndex + 1].trim().replace(/\s+/g, ' ');
         const nextTokens = nextLine.split(' ').filter(token => token.length > 1);
         if (nextTokens.length > 0) {
            bankName = tokens[0] + ' ' + nextTokens.join(' ');
         } else {
            bankName = tokens[0];
         }
      } else {
         bankName = tokens.join(' ');
      }
    }

    // --- Step 3: Extract Account Number ---
    let accountNumber = '';
    const accountPatterns = [
      /Account\s*Number:\s*([\d\s-]+)/i,
      /Acct#?\s*([\d\s-]+)/i,
      /Card\s*#\s*([\d\s-]{16,})/i,
      /A\s*N\s*:\s*([\d\s-]+)/i  // Pattern for "A N:"
    ];
    for (const pattern of accountPatterns) {
      const match = processedText.match(pattern);
      if (match && match[1]) {
        accountNumber = match[1].replace(/\D/g, '').slice(0, 16);
        break;
      }
    }

    // --- Step 4: Extract Transactions Using a Global Regex ---
    // This regex finds every occurrence of a date followed (non-greedily) by a dollar amount.
    const transactionRegex = /(\d{2}-\d{2}-\d{4}).*?\$([\d,]+\.\d{2})/gs;
    let depositAmounts: number[] = [];
    let withdrawalAmounts: number[] = [];
    let m: RegExpExecArray | null;

    // Process each occurrence.
    while ((m = transactionRegex.exec(processedText)) !== null) {
      const date = m[1];
      const amount = parseFloat(m[2].replace(/[$,]/g, ''));
      // Take about 100 characters of context from before the match.
      const context = processedText.substring(Math.max(0, m.index - 100), m.index + 100);
      // If context includes deposit keywords, treat as deposit; otherwise, withdrawal.
      if (/(B E P|Deposit|Credit|Payroll|Incoming)/i.test(context)) {
        depositAmounts.push(amount);
      } else {
        withdrawalAmounts.push(amount);
      }
    }

    console.log('Extracted deposit amounts:', depositAmounts);
    console.log('Extracted withdrawal amounts:', withdrawalAmounts);

    const totalDeposits = depositAmounts.length > 0
      ? depositAmounts.reduce((sum, v) => sum + v, 0)
      : null;
    const totalWithdrawals = withdrawalAmounts.length > 0
      ? withdrawalAmounts.reduce((sum, v) => sum + v, 0)
      : null;

    return {
      bankName: bankName || 'NOT FOUND',
      accountNumber: accountNumber || 'NOT FOUND',
      totalDeposits,
      totalWithdrawals
    };
  }

  isFormValid(): boolean {
    return !!(
      this.formData.primaryBank &&
      this.formData.bankAccount &&
      this.formData.monthlyExpenses &&
      this.formData.existingLoans &&
      this.formData.otherLiabilities &&
      this.formData.monthlyIncome &&
      this.formData.bankStatementFile
    );
  }

  onSubmit() {
    if (!this.isFormValid()) {
      console.warn('Form invalid. Missing fields:', {
        primaryBank: !!this.formData.primaryBank,
        bankAccount: !!this.formData.bankAccount,
        monthlyExpenses: !!this.formData.monthlyExpenses,
        existingLoans: !!this.formData.existingLoans,
        otherLiabilities: !!this.formData.otherLiabilities,
        monthlyIncome: !!this.formData.monthlyIncome,
        bankStatementFile: !!this.formData.bankStatementFile
      });
      alert('Please complete all required fields');
      return;
    }
  
    console.log('Submitting step 3 data:', this.formData);
    
    this.loanAppService.saveStep(3, this.formData).subscribe({
      next: () => {
        console.log('Step 3 saved successfully, navigating to summary');
        this.router.navigate(['/loan-application/summary']).then(navSuccess => {
          if (!navSuccess) {
            console.error('Navigation failed silently');
            this.router.navigate(['/loan-application/summary']); // Force navigation
          }
        });
      },
      error: (err) => {
        console.error('Save failed:', err);
        alert('Failed to save. Please try again.');
      }
    });
  }

  saveDraft() {
    this.loanAppService.saveDraft(3, this.formData).subscribe({
      next: () => alert('Draft saved successfully!'),
      error: (err) => console.error('Draft save failed:', err)
    });
  }


  goBack() {
    this.router.navigate(['/loan-application/employment-info']);
  }
}
