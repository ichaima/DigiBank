import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 


@Component({
  selector: 'app-employment-info',
  imports: [FormsModule, RouterModule],
  templateUrl: './employment-info.component.html',
  styleUrls: ['./employment-info.component.css']
})
export class EmploymentInfoComponent {
  employmentStatus: string = '';
  companyName: string = '';
  jobTitle: string = '';
  yearsInJob: string = '';
  monthlyIncome: number | null = null;
  otherIncome: string = '';

  constructor(private router: Router) {}

  onSubmit() {
    // Save the data and navigate to the next step
    this.router.navigate(['/loan-application/financial-info']);
  }

  goBack() {
    this.router.navigate(['/loan-application/personal-info']);
  }
}
