import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BankagentOverviewComponent } from './bankagent-overview.component';

describe('BankagentOverviewComponent', () => {
  let component: BankagentOverviewComponent;
  let fixture: ComponentFixture<BankagentOverviewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BankagentOverviewComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BankagentOverviewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
