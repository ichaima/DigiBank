import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 

@Component({
  selector: 'app-submission',
  imports: [FormsModule, RouterModule],
  templateUrl: './submission.component.html',
  styleUrls: ['./submission.component.css']
})
export class SubmissionComponent {
  constructor(private router: Router) {}

  goToDashboard() {
    this.router.navigate(['/user-dashboard']); // Navigate to the dashboard
  }

  downloadSummary() {
    // Logic to download the summary (e.g., generate a PDF)
    console.log('Downloading summary...');
  }
}