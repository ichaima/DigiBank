import { Component, HostListener } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { trigger, state, style, animate, transition } from '@angular/animations';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterModule, CommonModule],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css'],
  animations: [
    trigger('fadeIn', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(20px)' }),
        animate('600ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
      ])
    ]),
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
    ]),
    trigger('faqAnimation', [
      transition(':enter', [
        style({ height: 0, opacity: 0 }),
        animate('300ms ease-out', style({ height: '*', opacity: 1 }))
      ]),
      transition(':leave', [
        animate('300ms ease-in', style({ height: 0, opacity: 0 }))
      ])
    ]),
    trigger('cardAnimation', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(30px)' }),
        animate('400ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
      ])
    ]),
    trigger('featureAnimation', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateX(-20px)' }),
        animate('400ms ease-out', style({ opacity: 1, transform: 'translateX(0)' }))
      ])
    ]),
    trigger('stepAnimation', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateX(-30px)' }),
        animate('500ms ease-out', style({ opacity: 1, transform: 'translateX(0)' }))
      ])
    ]),
    trigger('testimonialAnimation', [
      transition(':enter', [
        style({ opacity: 0, transform: 'scale(0.95)' }),
        animate('400ms ease-out', style({ opacity: 1, transform: 'scale(1)' }))
      ])
    ])
  ]
})
export class HomeComponent {
  isLoggedIn: boolean = false;
  userName: string = 'User';
  showDropdown: boolean = false;
  isScrolled: boolean = false;
  mobileMenuOpen: boolean = false; // Added mobile menu state
  faqs: { question: string, answer: string, isOpen: boolean }[] = [
    { 
      question: 'How do I apply for a personal loan?', 
      answer: 'Click "Simulate Your Loan" to begin our easy application process. You can check your rate without impacting your credit score.', 
      isOpen: false 
    },
    { 
      question: 'What are the eligibility requirements?', 
      answer: 'You must be at least 18 years old, have a valid ID, proof of income, and meet our credit criteria.', 
      isOpen: false 
    },
    { 
      question: 'How long does funding take?', 
      answer: 'Most approved applications receive funds as soon as the next business day.', 
      isOpen: false 
    }
  ];

  constructor(private authService: AuthService) {
    this.checkLoginStatus();
  }

  @HostListener('window:scroll')
  onScroll() {
    this.isScrolled = window.scrollY > 50;
  }

  // Added mobile menu toggle function
  toggleMobileMenu() {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  // Added scroll to function
  scrollTo(sectionId: string) {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
      if (this.mobileMenuOpen) {
        this.mobileMenuOpen = false; // Close mobile menu after navigation
      }
    }
  }

  checkLoginStatus() {
    this.isLoggedIn = this.authService.isAuthenticated(false); // No redirect
    if (this.isLoggedIn) {
      this.userName = this.authService.currentUserValue?.username || 'User';
    }
  }

  toggleDropdown() {
    this.showDropdown = !this.showDropdown;
  }

  logout() {
    this.authService.logout();
    this.isLoggedIn = false;
    this.showDropdown = false;
  }

  toggleFaq(index: number) {
    this.faqs[index].isOpen = !this.faqs[index].isOpen;
  }
}