import { Component, OnInit, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ReportService, Report } from '../services/report.service';
import { trigger, transition, style, animate } from '@angular/animations';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-admin-reports',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatSnackBarModule,
    MatButtonModule
  ],
  templateUrl: './admin-reports.component.html',
  styleUrls: ['./admin-reports.component.css'],
  animations: [
    trigger('fadeIn', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(10px)' }),
        animate('500ms ease-in-out', style({ opacity: 1, transform: 'translateY(0)' }))
      ])
    ])
  ]
})
export class AdminReportsComponent implements OnInit {
  reports: Report[] = [];
  isDarkMode: boolean = false;

  constructor(
    private reportService: ReportService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit() {
    this.loadReports();
  }

  loadReports() {
    this.reportService.getReports().subscribe({
      next: (reports) => {
        this.reports = reports.map(report => ({
          ...report,
          userName: report.userName || 'Anonymous',
          createdAt: new Date(report.createdAt).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
          })
        }));
      },
      error: (err) => {
        console.error('Failed to load reports:', err);
        this.snackBar.open('Failed to load reports', 'Close', { duration: 3000 });
      }
    });
  }

  toggleDarkMode() {
    this.isDarkMode = !this.isDarkMode;
  }

  openReportDialog(report: Report) {
    this.dialog.open(ReportDetailsDialogComponent, {
      width: '600px',
      data: { ...report },
      panelClass: this.isDarkMode ? 'dark-dialog' : ''
    }).afterClosed().subscribe(result => {
      if (result?.action === 'fixed') {
        this.markAsFixed({ ...report });
      }
    });
  }

  markAsFixed(report: Report) {
    if (report.status === 'Fixed') return;
    this.reportService.markAsFixed(report.id).subscribe({
      next: () => {
        report.status = 'Fixed';
        this.snackBar.open(`Report #${report.id} marked as fixed`, 'Close', { duration: 3000 });
      },
      error: (err) => {
        console.error('Failed to mark report as fixed:', err);
        this.snackBar.open('Failed to mark report as fixed', 'Close', { duration: 3000 });
      }
    });
  }
}

@Component({
  selector: 'app-report-details-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule],
  template: `
    <div class="{{ isDarkMode ? 'bg-navy-800 text-beige-100' : 'bg-white text-navy-800' }} p-6 rounded-lg">
      <h2 mat-dialog-title class="text-2xl font-bold" style="font-family: 'Playfair Display', serif;">
        Report #{{ data.id }} Details
      </h2>
      <mat-dialog-content class="space-y-4">
        <div class="p-4 rounded-lg {{ isDarkMode ? 'bg-navy-700 border-navy-600' : 'bg-beige-50 border-beige-200' }} border">
          <h4 class="text-sm {{ isDarkMode ? 'text-beige-300' : 'text-slate-600' }}">User</h4>
          <p class="text-lg font-medium">{{ data.userName || 'Anonymous' }}</p>
        </div>
        <div class="p-4 rounded-lg {{ isDarkMode ? 'bg-navy-700 border-navy-600' : 'bg-beige-50 border-beige-200' }} border">
          <h4 class="text-sm {{ isDarkMode ? 'text-beige-300' : 'text-slate-600' }}">Email</h4>
          <p class="text-lg font-medium">{{ data.email || 'Not provided' }}</p>
        </div>
        <div class="p-4 rounded-lg {{ isDarkMode ? 'bg-navy-700 border-navy-600' : 'bg-beige-50 border-beige-200' }} border">
          <h4 class="text-sm {{ isDarkMode ? 'text-beige-300' : 'text-slate-600' }}">Issue</h4>
          <p class="text-lg font-medium">{{ data.issue }}</p>
        </div>
        <div class="p-4 rounded-lg {{ isDarkMode ? 'bg-navy-700 border-navy-600' : 'bg-beige-50 border-beige-200' }} border">
          <h4 class="text-sm {{ isDarkMode ? 'text-beige-300' : 'text-slate-600' }}">Status</h4>
          <span class="status-badge inline-block px-3 py-1 rounded-full text-sm font-medium"
                [ngClass]="{
                  'bg-green-100 text-green-800': data.status === 'Fixed',
                  'bg-yellow-100 text-yellow-800': data.status === 'In Progress',
                  'bg-red-100 text-red-800': data.status === 'Pending'
                }">
            {{ data.status }}
          </span>
        </div>
        <div class="p-4 rounded-lg {{ isDarkMode ? 'bg-navy-700 border-navy-600' : 'bg-beige-50 border-beige-200' }} border">
          <h4 class="text-sm {{ isDarkMode ? 'text-beige-300' : 'text-slate-600' }}">Date</h4>
          <p class="text-lg font-medium">{{ data.createdAt }}</p>
        </div>
      </mat-dialog-content>
      <mat-dialog-actions class="flex justify-end gap-4 mt-4">
        <button mat-button (click)="dialogRef.close()"
                class="px-4 py-2 {{ isDarkMode ? 'bg-navy-700 text-beige-100 hover:bg-navy-600' : 'bg-beige-200 text-navy-800 hover:bg-beige-300' }} rounded-lg">
          Close
        </button>
        <button mat-button (click)="dialogRef.close({ action: 'fixed' })"
                [disabled]="data.status === 'Fixed'"
                class="px-4 py-2 rounded-lg flex items-center"
                [ngClass]="data.status === 'Fixed' ? 'bg-green-500 text-white cursor-not-allowed' : 'bg-gold-400 text-navy-800 hover:bg-gold-500'">
          <i class="fas fa-check mr-2"></i> {{ data.status === 'Fixed' ? 'Fixed' : 'Mark as Fixed' }}
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .status-badge {
      min-width: 80px;
      text-align: center;
    }
    :host ::ng-deep .mat-mdc-dialog-content {
      max-height: 60vh !important;
    }
  `]
})
export class ReportDetailsDialogComponent {
  isDarkMode: boolean;
  constructor(
    public dialogRef: MatDialogRef<ReportDetailsDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: Report
  ) {
    this.isDarkMode = document.querySelector('.bg-navy-900') !== null;
  }
}