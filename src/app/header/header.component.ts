import { Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { trigger, state, style, animate, transition, query, stagger } from '@angular/animations';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.css'],
  animations: [
    trigger('dropdownAnimation', [
      state('open', style({ 
        opacity: 1, 
        transform: 'translateY(0) scaleY(1)',
      })),
      state('closed', style({ 
        opacity: 0, 
        transform: 'translateY(-10px) scaleY(0.95)',
      })),
      transition('closed => open', [
        animate('200ms cubic-bezier(0.4, 0, 0.2, 1)')
      ]),
      transition('open => closed', [
        animate('150ms cubic-bezier(0.4, 0, 0.2, 1)')
      ])
    ]),
    trigger('mobileMenuAnimation', [
      state('open', style({ 
        opacity: 1,
        height: '*',
      })),
      state('closed', style({ 
        opacity: 0,
        height: '0',
      })),
      transition('closed => open', [
        animate('250ms cubic-bezier(0.4, 0, 0.2, 1)')
      ]),
      transition('open => closed', [
        animate('200ms cubic-bezier(0.4, 0, 0.2, 1)')
      ])
    ]),
    trigger('menuItemAnimation', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateX(-10px)' }),
        animate('200ms ease-out', 
          style({ opacity: 1, transform: 'translateX(0)' }))
      ]),
      transition(':leave', [
        animate('150ms ease-in', 
          style({ opacity: 0, transform: 'translateX(-10px)' }))
      ])
    ])
  ]
})
export class HeaderComponent implements OnInit {
  isLoggedIn: boolean = false;
  isBankAgent: boolean = false;
  isDigiBankAdmin: boolean = false; // New property for digibank_admin
  userName: string = 'Guest';
  showDropdown: boolean = false;
  isScrolled: boolean = false;
  mobileMenuOpen: boolean = false;

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit() {
    this.checkLoginStatus();
    
    // Subscribe to auth changes
    this.authService.currentUser.subscribe(user => {
      this.isLoggedIn = !!user;
      this.isBankAgent = this.authService.isBankAgent();
      this.isDigiBankAdmin = this.authService.hasRole('digibank_admin'); // Check digibank_admin role
      
      if (user) {
        this.userName = user.firstName || user.username || 'Guest';

      } else {
        this.userName = 'Guest';
      }
    });
  }

  @HostListener('window:scroll')
  onScroll() {
    this.isScrolled = window.scrollY > 50;
  }

  checkLoginStatus() {
    this.isLoggedIn = this.authService.isAuthenticated();
    this.isBankAgent = this.authService.isBankAgent();
    this.isDigiBankAdmin = this.authService.hasRole('digibank_admin'); // Check digibank_admin role
    
    if (this.isLoggedIn) {
      const user = this.authService.currentUserValue;
      this.userName = user?.firstName || user?.username || 'Guest';
    }
  }

  // Enhanced toggleDropdown with animation consideration
  toggleDropdown() {
    this.showDropdown = !this.showDropdown;
    if (this.mobileMenuOpen) {
      this.mobileMenuOpen = false;
    }
  }

  // Enhanced toggleMobileMenu with animation consideration
  toggleMobileMenu() {
    this.mobileMenuOpen = !this.mobileMenuOpen;
    if (this.showDropdown) {
      this.showDropdown = false;
    }
  }

  logout() {
    this.authService.logout();
    this.isLoggedIn = false;
    this.isBankAgent = false;
    this.isDigiBankAdmin = false; // Reset digibank_admin
    this.showDropdown = false;
    this.mobileMenuOpen = false;
    this.userName = 'Guest';
    this.router.navigate(['/']);
  }

  navigateToDrafts() {
    if (this.isLoggedIn) {
      this.router.navigate(['/user-dashboard/drafts']);
    } else {
      this.router.navigate(['/login'], {
        queryParams: { returnUrl: '/user-dashboard/drafts' }
      });
    }
    this.showDropdown = false;
    this.mobileMenuOpen = false;
  }

  navigateToAgentDashboard() {
    this.router.navigate(['/bankagent-dashboard/bankagent-applications']);
    this.showDropdown = false;
    this.mobileMenuOpen = false;
  }

  navigateToArchive() {
    this.router.navigate(['/bankagent-dashboard/archive']);
    this.showDropdown = false;
    this.mobileMenuOpen = false;
  }

  navigateToReports() {
    this.router.navigate(['/admin-reports']);
    this.showDropdown = false;
    this.mobileMenuOpen = false;
  }
  navigateToStats() {
    this.router.navigate(['/admin-stats']);
    this.showDropdown = false;
    this.mobileMenuOpen = false;
  }
}