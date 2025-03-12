import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewExplanationComponent } from './view-explanation.component';

describe('ViewExplanationComponent', () => {
  let component: ViewExplanationComponent;
  let fixture: ComponentFixture<ViewExplanationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewExplanationComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewExplanationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
