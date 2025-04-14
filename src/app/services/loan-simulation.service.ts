// loan-simulation.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, tap } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class LoanSimulationService {
  private baseUrl = 'http://localhost:9090/api/loan-simulation';
  private simulationData = new BehaviorSubject<any>(null);
  
  constructor(private http: HttpClient) {}

  simulateLoan(loanDetails: any): Observable<any> {
    return this.http.post(this.baseUrl, loanDetails).pipe(
      tap(response => {
        // Store both request and response
        const fullData = {
          request: loanDetails,
          response: response
        };
        this.simulationData.next(fullData);
        localStorage.setItem('loanSimulationData', JSON.stringify(fullData));
      })
    );
  }

  getSimulationData() {
    const storedData = localStorage.getItem('loanSimulationData');
    if (storedData) {
      this.simulationData.next(JSON.parse(storedData));
    }
    return this.simulationData.asObservable();
  }
}