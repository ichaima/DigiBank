import { Component } from '@angular/core';
import { Router } from '@angular/router'; 
import { RouterModule } from '@angular/router'; 
import { AuthService } from '../services/auth.service';
import { HeaderComponent } from '../header/header.component';
import { FooterComponent } from '../footer/footer.component';

@Component({
  selector: 'app-offers',
  standalone: true,
  imports: [HeaderComponent, FooterComponent, RouterModule], // 
  templateUrl: './offers.component.html',
  styleUrls: ['./offers.component.css']
})
export class OffersComponent {
  constructor(private router: Router, private authService: AuthService) {} 

  applyForLoan() {
    if (this.authService.isAuthenticated()) {
      this.router.navigate(['/apply']);
    } else {
      this.router.navigate(['/login']);
    }
  }
}
