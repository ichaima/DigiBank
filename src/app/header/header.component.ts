import { Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { trigger, state, style, animate, transition } from '@angular/animations';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.css'],
  animations: [
    trigger('dropdownAnimation', [
      state('open', style({ opacity: 1, transform: 'scaleY(1)' })),
      state('closed', style({ opacity: 0, transform: 'scaleY(0)' })),
      transition('closed => open', animate('200ms ease-in')),
      transition('open => closed', animate('200ms ease-out'))
    ]),
    trigger('mobileMenuAnimation', [
      state('open', style({ opacity: 1, height: '*' })),
      state('closed', style({ opacity: 0, height: '0' })),
      transition('closed => open', animate('200ms ease-in')),
      transition('open => closed', animate('200ms ease-out'))
    ])
  ]
})
export class HeaderComponent implements OnInit {
  isLoggedIn: boolean = false;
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
    if (this.isLoggedIn) {
      const user = this.authService.currentUserValue;
      this.userName = user?.firstName || user?.username || 'Guest';
    }
  }

  toggleDropdown() {
    this.showDropdown = !this.showDropdown;
  }

  toggleMobileMenu() {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  logout() {
    this.authService.logout();
    this.isLoggedIn = false;
    this.showDropdown = false;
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
}