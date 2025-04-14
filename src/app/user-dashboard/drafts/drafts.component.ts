import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; 
import { CommonModule } from '@angular/common';
import { LoanApplicationService } from '@app/services/loan-application.service';

@Component({
  selector: 'app-drafts',
  imports: [FormsModule,CommonModule, RouterModule],
  templateUrl: './drafts.component.html',
  styleUrl: './drafts.component.css'
})
export class DraftsComponent implements OnInit {
  drafts: Array<{
    id: string;
    step: number;
    created: Date;
  }> = [];

  constructor(
    private loanAppService: LoanApplicationService,
    private router: Router
  ) {}

  ngOnInit() {
    this.loadDrafts();
  }

  loadDrafts() {
    this.loanAppService.getDrafts().subscribe((drafts: any[]) => {
      this.drafts = drafts.map(d => ({
        id: d.id,
        step: d.step,
        created: new Date(d.createdAt)
      }));
    });
  }

  continueDraft(draft: any) {
    this.loanAppService.restoreDraft(draft.id).subscribe(() => {
      this.router.navigate([`/loan-application/step${draft.step}`]);
    });
  }
}