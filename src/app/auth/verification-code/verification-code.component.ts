import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 

@Component({
  selector: 'app-verification-code',
  imports: [FormsModule, RouterModule],
  templateUrl: './verification-code.component.html',
  styleUrls: ['./verification-code.component.css']
})
export class VerificationCodeComponent {
  code: string[] = ['', '', '', '']; // Array to store the verification code

  constructor(private router: Router) {}

  onSubmit() {
    const fullCode = this.code.join(''); // Combine the code into a single string
    if (fullCode.length === 4) {
      this.router.navigate(['/reset-password']); // Redirect to reset password page
    } else {
      alert('Please enter a valid 4-digit code.');
    }
  }
}
