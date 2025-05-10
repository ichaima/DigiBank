import { Component, HostListener } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { trigger, state, style, animate, transition } from '@angular/animations';
import { AuthService } from '../services/auth.service';
import { ReportService } from '../services/report.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterModule, CommonModule, FormsModule],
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
    ]),
    trigger('modalAnimation', [
      state('open', style({ opacity: 1, transform: 'scale(1)' })),
      state('closed', style({ opacity: 0, transform: 'scale(0.95)' })),
      transition('closed => open', animate('200ms ease-in')),
      transition('open => closed', animate('200ms ease-out'))
    ])
  ]
})
export class HomeComponent {
  isLoggedIn: boolean = false;
  userName: string = 'User';
  showDropdown: boolean = false;
  isScrolled: boolean = false;
  mobileMenuOpen: boolean = false;
  showFeedbackModal: boolean = false;
  feedback: { userName?: string, email?: string, issue: string } = { issue: '' };
  feedbackError: string = '';
  feedbackSuccess: string = '';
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

  constructor(
    private authService: AuthService,
    private reportService: ReportService
  ) {
    this.checkLoginStatus();
  }

  @HostListener('window:scroll')
  onScroll() {
    this.isScrolled = window.scrollY > 50;
  }

  toggleMobileMenu() {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  scrollTo(sectionId: string) {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
      if (this.mobileMenuOpen) {
        this.mobileMenuOpen = false;
      }
    }
  }

  checkLoginStatus() {
    this.isLoggedIn = this.authService.isAuthenticated(false);
    if (this.isLoggedIn) {
      this.userName = this.authService.currentUserValue?.username || 'User';
      this.feedback.userName = this.authService.currentUserValue?.username;
      this.feedback.email = this.authService.currentUserValue?.email;
    }
  }

  toggleDropdown() {
    this.showDropdown = !this.showDropdown;
  }

  logout() {
    this.authService.logout();
    this.isLoggedIn = false;
    this.showDropdown = false;
    this.feedback = { issue: '' };
  }

  toggleFaq(index: number) {
    this.faqs[index].isOpen = !this.faqs[index].isOpen;
  }

  openFeedbackModal() {
    console.log('openFeedbackModal called'); // Debug log
    this.showFeedbackModal = true;
    this.feedbackError = '';
    this.feedbackSuccess = '';
    if (this.isLoggedIn) {
      const user = this.authService.currentUserValue;
      this.feedback.userName = user?.username;
      this.feedback.email = user?.email;
    } else {
      this.feedback = { issue: '' };
    }
  }

  closeFeedbackModal() {
    this.showFeedbackModal = false;
    this.feedbackError = '';
    this.feedbackSuccess = '';
  }

  submitFeedback() {
    if (!this.feedback.issue.trim()) {
      this.feedbackError = 'Please describe the issue.';
      return;
    }

    const reportData: any = {
      issue: this.feedback.issue.trim()
    };
    if (this.isLoggedIn) {
      reportData.userId = this.authService.getUserId();
      reportData.userName = this.feedback.userName;
      reportData.email = this.feedback.email;
    } else {
      reportData.userName = this.feedback.userName || 'Anonymous';
      reportData.email = this.feedback.email || null;
    }

    this.reportService.submitReport(reportData).subscribe({
      next: () => {
        this.feedbackSuccess = 'Thank you! Your feedback has been submitted.';
        this.feedback = { issue: '' };
        setTimeout(() => this.closeFeedbackModal(), 2000);
      },
      error: (err) => {
        this.feedbackError = err.message || 'Failed to submit feedback. Please try again.';
      }
    });
  }
}