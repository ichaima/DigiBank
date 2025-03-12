import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
@Component({
  selector: 'app-reset-password',
  imports: [FormsModule, RouterModule],
  templateUrl: './reset-password.component.html',
  styleUrls: ['./reset-password.component.css']
})
export class ResetPasswordComponent {
  newPassword: string = '';
  confirmPassword: string = '';

  constructor(private router: Router) {}

  onSubmit() {
    if (this.newPassword === this.confirmPassword) {
      alert('Password updated successfully!');
      this.router.navigate(['/login']); // Redirect to login page
    } else {
      alert('Passwords do not match. Please try again.');
    }
  }
}
