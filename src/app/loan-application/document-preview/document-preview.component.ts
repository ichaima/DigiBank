import { Component, Inject, SecurityContext } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { DomSanitizer } from '@angular/platform-browser';

@Component({
  selector: 'app-document-preview',
  standalone: true,
  imports: [
    CommonModule, 
    MatDialogModule, 
    MatButtonModule, 
    MatIconModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="document-preview-container">
      <div class="preview-header">
        <h2 class="preview-title">{{ data.title }}</h2>
        <button mat-icon-button (click)="onClose()" class="close-btn">
          <mat-icon>close</mat-icon>
        </button>
      </div>
      
      <div class="preview-content">
        <div *ngIf="isLoading" class="loading-overlay">
          <mat-spinner diameter="50"></mat-spinner>
          <p>Loading document...</p>
        </div>
        
        <ng-container *ngIf="!isLoading">
          <img *ngIf="isImage" 
               [src]="data.url" 
               (load)="onLoad()" 
               class="preview-image"
               alt="Document preview">
          
          <iframe *ngIf="isPDF" 
                  [src]="data.url" 
                  (load)="onLoad()"
                  class="preview-iframe"
                  title="Document preview"
                  frameborder="0"></iframe>
                  
          <div *ngIf="!isImage && !isPDF" class="unsupported-format">
            <mat-icon class="format-icon">insert_drive_file</mat-icon>
            <h3>Unsupported File Format</h3>
            <p>This file type cannot be previewed in the browser.</p>
            <a [href]="data.url" 
               download 
               class="download-btn" 
               mat-flat-button 
               color="primary">
              <mat-icon>download</mat-icon>
              Download File
            </a>
          </div>
        </ng-container>
      </div>
      
      <div class="preview-actions">
        <button mat-button (click)="onClose()">Close</button>
        <button *ngIf="!isLoading && (isImage || isPDF)" 
                mat-button 
                color="primary" 
                (click)="downloadDocument()">
          <mat-icon>download</mat-icon>
          Download
        </button>
      </div>
    </div>
  `,
  styles: [`
    .document-preview-container {
      display: flex;
      flex-direction: column;
      height: 100%;
      width: 100%;
      max-width: 900px;
      background: white;
      border-radius: 8px;
      overflow: hidden;
    }
    
    .preview-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 24px;
      background: #f8f8f8;
      border-bottom: 1px solid #e0e0e0;
    }
    
    .preview-title {
      margin: 0;
      font-size: 1.25rem;
      font-weight: 500;
      color: #333;
    }
    
    .close-btn {
      color: #666;
    }
    
    .preview-content {
      flex: 1;
      position: relative;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 20px;
      overflow: auto;
    }
    
    .loading-overlay {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      background: rgba(255, 255, 255, 0.8);
      z-index: 10;
    }
    
    .loading-overlay p {
      margin-top: 16px;
      color: #666;
    }
    
    .preview-image {
      max-width: 100%;
      max-height: 80vh;
      object-fit: contain;
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    }
    
    .preview-iframe {
      width: 100%;
      height: 80vh;
      border: none;
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    }
    
    .unsupported-format {
      text-align: center;
      padding: 40px 20px;
    }
    
    .format-icon {
      font-size: 60px;
      width: 60px;
      height: 60px;
      color: #757575;
      margin-bottom: 20px;
    }
    
    .unsupported-format h3 {
      margin: 0 0 8px;
      color: #333;
    }
    
    .unsupported-format p {
      color: #666;
      margin-bottom: 20px;
    }
    
    .download-btn {
      margin-top: 10px;
    }
    
    .preview-actions {
      display: flex;
      justify-content: flex-end;
      padding: 16px 24px;
      border-top: 1px solid #e0e0e0;
      background: #f8f8f8;
    }
    
    .preview-actions button {
      margin-left: 10px;
    }
  `]
})
export class DocumentPreviewComponent {
  isLoading = true;
  safeUrl: any;
  
  constructor(
    @Inject(MAT_DIALOG_DATA) public data: any,
    private dialogRef: MatDialogRef<DocumentPreviewComponent>,
    private sanitizer: DomSanitizer
  ) {
    // Sanitize the URL
    this.safeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
      this.sanitizer.sanitize(SecurityContext.URL, data.url) || ''
    );
  }

  get isImage(): boolean {
    return ['png', 'jpg', 'jpeg'].includes(this.data.type?.toLowerCase());
  }

  get isPDF(): boolean {
    return this.data.type?.toLowerCase() === 'pdf';
  }

  onLoad(): void {
    this.isLoading = false;
  }

  onClose(): void {
    this.dialogRef.close();
  }

  downloadDocument(): void {
    const url = this.sanitizer.sanitize(SecurityContext.URL, this.data.url);
    if (!url) return;
    
    const link = document.createElement('a');
    link.href = url;
    link.download = this.data.title || 'document';
    link.click();
  }
}