import { Component } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-application-details',
  templateUrl: './application-details.component.html',
  styleUrls: ['./application-details.component.css']
})
export class ApplicationDetailsComponent {

  constructor(private router: Router) {}

  goBack() {
    this.router.navigate(['/user-dashboard/applications']); // Adjust this route as needed
  }
}
