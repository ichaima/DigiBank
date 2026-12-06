import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BankagentDashboardComponent } from './bankagent-dashboard.component';

describe('BankagentDashboardComponent', () => {
  let component: BankagentDashboardComponent;
  let fixture: ComponentFixture<BankagentDashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BankagentDashboardComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BankagentDashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
