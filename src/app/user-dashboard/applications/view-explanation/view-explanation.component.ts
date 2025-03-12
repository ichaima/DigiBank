import { Component } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-view-explanation',
  templateUrl: './view-explanation.component.html',
  styleUrls: ['./view-explanation.component.css']
})
export class ViewExplanationComponent {

  constructor(private router: Router) {}

  goBack() {
    this.router.navigate(['/user-dashboard/applications']); // Adjust route as needed
  }

  contactSupport() {
    this.router.navigate(['/user-dashboard/support']); // Adjust route as needed
  }
}
