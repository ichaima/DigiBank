import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { LoanApplicationService } from '../../services/loan-application.service';
import { createWorker , PSM} from 'tesseract.js';

@Component({
  selector: 'app-personal-info',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './personal-info.component.html',
  styleUrls: ['./personal-info.component.css']
})
export class PersonalInfoComponent implements OnInit {
  formData = {
    fullName: '',
    dob: '',
    nationalId: '',
    address: '',
    maritalStatus: '',
    currentJob: '',
    idCardImage: null as File | null
    
  };

  isProcessing = false;
  ocrError: string | null = null;
  ocrSuccess = false;
  ocrConfidence: number | null = null;
  selectedFileName: string = '';
  uploadSuccess: boolean = false;


  constructor(
    private router: Router,
    private loanAppService: LoanApplicationService
  ) {}

  ngOnInit() {
    this.loanAppService.applicationData$.subscribe((data: any) => {
      if (data.step1) {
        this.formData = { ...this.formData, ...data.step1 };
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
    this.formData.idCardImage = file;
  
    try {
      const worker = await createWorker();
      await worker.load();
      await worker.reinitialize('eng');
      
      await worker.setParameters({
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789PAK/-< ',
        tessedit_pageseg_mode: '6' as PSM,
        preserve_interword_spaces: '1'
      });
  
      const { data: { text, confidence } } = await worker.recognize(file);
      this.ocrConfidence = confidence ?? null;
      await worker.terminate();
  
      console.log('RAW OCR TEXT:', text); 
  
      const extractedData = this.parsePakistaniID(text);
      this.formData = { ...this.formData, ...extractedData };
      this.ocrSuccess = true;
  
    } catch (err) {
      console.error('OCR Error:', err);
      this.ocrError = '❌ OCR failed. Please enter manually.';
    } finally {
      this.isProcessing = false;
    }
  }
  
  private parsePakistaniID(text: string): any {
    const rawText = text.toUpperCase();
  
    const rawLines = rawText.split(/\r?\n/);
    const lines = rawLines.map(line => line.trim()).filter(line => line.length > 0);
  
    console.log('--- OCR LINES START ---');
    lines.forEach((line, i) => console.log(`[${i}] ${line}`));
    console.log('--- OCR LINES END ---');
  
    let fullName = '';
    let dob = '';
    let nationalId = '';
    let address = '';
  
    const nameLineIndex = lines.findIndex(l => l.startsWith('NAME:') || l.startsWith('NAME '));
    if (nameLineIndex !== -1) {
      fullName = lines[nameLineIndex].replace(/^NAME[:\s]+/, '')
                                    .split(/FATHER|SON OF|PARENT/)[0].trim();
    }
    if (!fullName) {
      const mrzLine = lines.find(l => l.includes('<') && l.includes('REHMAN'));
      if (mrzLine) {
        const tokens = mrzLine.split('<').filter(token => token.length > 0);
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
    
    const dobRegexPrinted = /DATE OF BIRTH[:\s]+(\d{2})[\/\-](\d{2})[\/\-](\d{4})/i;
    for (const line of lines) {
      const match = line.match(dobRegexPrinted);
      if (match) {
        // We assume printed format is MM/DD/YYYY.
        dob = `${match[1]}/${match[2]}/${match[3]}`;
        break;
      }
    }
    if (!dob) {
      const mrzDOBRegex = /(\d{2})(\d{2})(\d{2})\d?[MF]/i;
      const mrzDOBMatch = rawText.match(mrzDOBRegex);
      if (mrzDOBMatch) {
        const yy = mrzDOBMatch[1];
        const mm = mrzDOBMatch[2];
        const dd = mrzDOBMatch[3];
        const year = parseInt(yy, 10) > 30 ? `19${yy}` : `20${yy}`;
        dob = `${mm}/${dd}/${year}`;
      }
    }
    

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
    

    const presentRegex = /PRESENT ADDRESS\s*[:\-]?\s*(.*)/i;
    let presentIndex = lines.findIndex(l => presentRegex.test(l));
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
    const mrzIndex = lines.findIndex(l => l.includes('<'));
    if (!address && mrzIndex > 0) {

      const startIdx = Math.max(0, mrzIndex - 4);
      const addressLines = lines.slice(startIdx, mrzIndex);

      address = addressLines.join(' ');
    }
    address = address.replace(/\s{2,}/g, ' ').replace(/[^A-Z0-9.,\s'-]/gi, '').trim();
  
    return {
      fullName: fullName || 'NOT FOUND',
      dob: dob || 'NOT FOUND',
      nationalId: nationalId || 'NOT FOUND',
      address: address || 'NOT FOUND',
      maritalStatus: '',
      currentJob: ''
    };
  }
  
  onSubmit() {
    if (!this.formData.idCardImage) {
      alert('ID card upload is required!');
      return;
    }
  
    // First upload the ID card
    this.loanAppService.uploadIdCard(this.formData.idCardImage).subscribe({
      next: (uploadResponse) => {
        // Then save step data
        this.loanAppService.saveStep(1, {
          ...this.formData,
          idCardUrl: uploadResponse.fileUrl // Store the returned URL
        }).subscribe({
          next: () => this.router.navigate(['/loan-application/employment-info']),
          error: (err) => alert('Save failed: ' + err?.message)
        });
      },
      error: (err) => alert('ID card upload failed: ' + err?.message)
    });
  }

  goBack() {
    this.router.navigate(['/offers']);
  }
}



