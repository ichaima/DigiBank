import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 

@Component({
  selector: 'app-forgot-password',
  imports: [FormsModule, RouterModule],
  templateUrl: './forgot-password.component.html',
  styleUrls: ['./forgot-password.component.css']
})
export class ForgotPasswordComponent {
  emailOrPhone: string = '';

  constructor(private router: Router) {}

  onSubmit() {
    // Simulate sending a reset code
    alert(`Reset code sent to ${this.emailOrPhone}`);
    this.router.navigate(['/reset-password']); // Redirect to reset password page
  }
}
