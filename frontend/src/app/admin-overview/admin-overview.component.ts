import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
@Component({
  selector: 'app-admin-overview',
  imports: [CommonModule,FormsModule, RouterModule],
  templateUrl: './admin-overview.component.html',
  styleUrl: './admin-overview.component.css'
})
export class AdminOverviewComponent {
  constructor(private router: Router) {}

  viewReports() {
    this.router.navigate(['/admin-reports']);
  }
}