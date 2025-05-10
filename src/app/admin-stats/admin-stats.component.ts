import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgChartsModule } from 'ng2-charts';
import { StatsService, Stats } from '../services/stats.service';
import { AuthService } from '../services/auth.service';
import { ChartConfiguration, ChartData, ChartType } from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { trigger, transition, style, animate } from '@angular/animations';

@Component({
  selector: 'app-admin-stats',
  standalone: true,
  imports: [CommonModule, NgChartsModule],
  templateUrl: './admin-stats.component.html',
  styleUrls: ['./admin-stats.component.css'],
  animations: [
    trigger('fadeIn', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(10px)' }),
        animate('500ms ease-in-out', style({ opacity: 1, transform: 'translateY(0)' }))
      ])
    ])
  ]
})
export class AdminStatsComponent implements OnInit, OnDestroy {
  stats: Stats | null = null;
  error: string = '';
  isDarkMode: boolean = false;
  loanChartData: ChartData<'bar'> = { labels: [], datasets: [] };
  feedbackChartData: ChartData<'pie'> = { labels: [], datasets: [] };
  loanChartType: ChartType = 'bar';
  feedbackChartType: ChartType = 'pie';
  chartPlugins = [ChartDataLabels];
  loanChartOptions: ChartConfiguration['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { font: { size: 12, family: 'Inter' } } },
      tooltip: {
        backgroundColor: '#1e3a8a',
        bodyFont: { family: 'Inter', size: 10 },
        callbacks: {
          label: (context) => `${context.dataset.label}: ${context.raw}`
        }
      },
      datalabels: {
        anchor: 'end',
        align: 'top',
        font: { size: 10, family: 'Inter' },
        formatter: (value) => value > 0 ? value : ''
      }
    },
    scales: {
      y: { beginAtZero: true, ticks: { font: { family: 'Inter', size: 10 } } },
      x: { ticks: { font: { family: 'Inter', size: 10 } } }
    },
    animation: { duration: 500 }
  };
  feedbackChartOptions: ChartConfiguration['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { font: { size: 12, family: 'Inter' } } },
      tooltip: {
        backgroundColor: '#1e3a8a',
        bodyFont: { family: 'Inter', size: 10 },
        callbacks: {
          label: (context) => `${context.label}: ${context.raw}`
        }
      },
      datalabels: {
        font: { size: 10, family: 'Inter' },
        formatter: (value, context) => value > 0 ? `${context.chart.data.labels![context.dataIndex]}` : ''
      }
    },
    animation: { duration: 500 }
  };

  private isFetching = false;
  private fetchSubject = new Subject<void>();
  private subscription: Subscription | null = null;

  constructor(
    private statsService: StatsService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.subscription = this.fetchSubject.pipe(
      debounceTime(300)
    ).subscribe(() => this.loadStats());
    this.fetchStats();
  }

  ngOnDestroy(): void {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
  }

  toggleDarkMode() {
    this.isDarkMode = !this.isDarkMode;
  }

  private fetchStats(): void {
    this.fetchSubject.next();
  }

  private loadStats(): void {
    if (this.isFetching) return;
    this.isFetching = true;
    this.statsService.getStats().subscribe({
      next: (stats) => {
        this.stats = stats;
        this.setupCharts();
        this.isFetching = false;
      },
      error: (err) => {
        console.error('Failed to load stats:', err);
        this.error = 'Failed to load stats. Please try again.';
        this.isFetching = false;
      }
    });
  }

  private setupCharts() {
    if (!this.stats) return;

    // Loan Application Status Bar Chart
    const loanStatuses = this.stats.loanApplicationStatuses || {};
    const loanLabels = Object.keys(loanStatuses).map(status => {
      return status.toLowerCase().split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
    });
    const loanData = Object.values(loanStatuses);
    this.loanChartData = {
      labels: loanLabels,
      datasets: [{
        label: 'Loan Applications',
        data: loanData,
        backgroundColor: ['#f59e0b', '#1e3a8a', '#ef4444', '#10b981'],
        borderColor: ['#d97706', '#1e40af', '#dc2626', '#059669'],
        borderWidth: 1,
        maxBarThickness: 30
      }]
    };

    // Feedback Report Status Pie Chart
    const feedbackStatuses = this.stats.feedbackReportStatuses || {};
    const feedbackLabels = Object.keys(feedbackStatuses).map(status => status.charAt(0).toUpperCase() + status.slice(1).toLowerCase());
    const feedbackData = Object.values(feedbackStatuses);
    this.feedbackChartData = {
      labels: feedbackLabels,
      datasets: [{
        label: 'Feedback Reports',
        data: feedbackData,
        backgroundColor: ['#f59e0b', '#10b981', '#1e3a8a'],
        borderColor: ['#d97706', '#059669', '#1e40af'],
        borderWidth: 1
      }]
    };
  }
}