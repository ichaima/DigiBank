import { Component } from '@angular/core';
import { RouterModule, Router, NavigationEnd} from '@angular/router'; // Import RouterModule
import { CommonModule } from '@angular/common';
import { HeaderComponent } from './header/header.component'; // Import HeaderComponent
import { FooterComponent } from './footer/footer.component'; // Import FooterComponent

@Component({
  selector: 'app-root',
  standalone: true, // Mark the component as standalone
  imports: [RouterModule, HeaderComponent, CommonModule, FooterComponent], // Add imports here
  template: `<router-outlet></router-outlet>`,
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  title = 'digibank';
  showHeaderFooter: boolean = true;

  constructor(private router: Router) {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        // Hide header and footer for specific admin pages
        this.showHeaderFooter = !(
          event.url.includes('/user-dashboard') || 
          event.url.includes('/bankagent-dashboard') ||
          event.url.includes('/admin-overview') || 
          event.url.includes('/admin-reports')
        );
      }
    });
  }
}