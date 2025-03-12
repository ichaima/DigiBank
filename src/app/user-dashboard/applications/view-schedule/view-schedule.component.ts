import { Component } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-view-schedule',
  templateUrl: './view-schedule.component.html',
  styleUrls: ['./view-schedule.component.css']
})
export class ViewScheduleComponent {

  constructor(private router: Router) {}

  goBack(): void {
    this.router.navigate(['/user-dashboard/applications']); 
  }
}
