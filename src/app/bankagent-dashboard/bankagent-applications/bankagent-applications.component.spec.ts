import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BankagentApplicationsComponent } from './bankagent-applications.component';

describe('BankagentApplicationsComponent', () => {
  let component: BankagentApplicationsComponent;
  let fixture: ComponentFixture<BankagentApplicationsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BankagentApplicationsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BankagentApplicationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
