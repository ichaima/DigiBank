import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 

@Component({
  selector: 'app-personal-info',
  imports: [FormsModule, RouterModule],
  templateUrl: './personal-info.component.html',
  styleUrls: ['./personal-info.component.css']
})
export class PersonalInfoComponent {
  fullName: string = '';
  dob: string = '';
  nationalId: string = '';
  address: string = '';
  maritalStatus: string = '';
  currentJob: string = '';

  constructor(private router: Router) {}

  onSubmit() {
    // Save the data and navigate to the next step
    this.router.navigate(['/loan-application/employment-info']);
  }

  goBack() {
    this.router.navigate(['/offers']); 
  }
}
