import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-document-preview',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>
      <img *ngIf="data.type === 'png' || data.type === 'jpg' || data.type === 'jpeg'" [src]="data.url" style="max-width: 100%">
      <iframe *ngIf="data.type === 'pdf'" [src]="data.url" 
              style="width: 100%; height: 70vh"></iframe>
    </mat-dialog-content>
    <mat-dialog-actions>
      <button mat-button mat-dialog-close>Close</button>
    </mat-dialog-actions>
  `
})
export class DocumentPreviewComponent {
  constructor(@Inject(MAT_DIALOG_DATA) public data: any) {}
}
