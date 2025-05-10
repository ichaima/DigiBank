import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { FormsModule } from '@angular/forms';
import { MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-reject-dialog',
  standalone: true,
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatIconModule],
  templateUrl: './reject-dialog.component.html',
  styles: []
})
export class RejectDialogComponent {
  selectedReason: string = '';
  customReason: string = '';

  constructor(
    public dialogRef: MatDialogRef<RejectDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { applicationId: number }
  ) {}

  isValidReason(): boolean {
    return this.selectedReason !== '' && (this.selectedReason !== 'Other' || this.customReason.trim() !== '');
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  onSubmit(): void {
    if (this.isValidReason()) {
      const reason = this.selectedReason === 'Other' 
        ? this.customReason 
        : `${this.selectedReason}${this.customReason ? ': ' + this.customReason : ''}`;
      this.dialogRef.close(reason);
    }
  }
}