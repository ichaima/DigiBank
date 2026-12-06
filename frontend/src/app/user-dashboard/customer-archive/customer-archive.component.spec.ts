import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CustomerArchiveComponent } from './customer-archive.component';

describe('CustomerArchiveComponent', () => {
  let component: CustomerArchiveComponent;
  let fixture: ComponentFixture<CustomerArchiveComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomerArchiveComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CustomerArchiveComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
