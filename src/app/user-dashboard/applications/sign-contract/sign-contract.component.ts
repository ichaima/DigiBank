import { Component, ViewChild, ElementRef, AfterViewInit } from '@angular/core';

@Component({
  selector: 'app-sign-contract',
  templateUrl: './sign-contract.component.html',
  styleUrls: ['./sign-contract.component.css']
})
export class SignContractComponent implements AfterViewInit {
  @ViewChild('signaturePad', { static: false }) signaturePad!: ElementRef<HTMLCanvasElement>;
  private ctx!: CanvasRenderingContext2D | null;
  private isDrawing = false;

  ngAfterViewInit(): void {
    this.initializeSignaturePad();
  }

  initializeSignaturePad(): void {
    if (this.signaturePad) {
      this.ctx = this.signaturePad.nativeElement.getContext('2d');
      if (this.ctx) {
        this.ctx.strokeStyle = '#000';
        this.ctx.lineWidth = 2;
        this.signaturePad.nativeElement.addEventListener('mousedown', this.startDrawing.bind(this));
        this.signaturePad.nativeElement.addEventListener('mousemove', this.draw.bind(this));
        this.signaturePad.nativeElement.addEventListener('mouseup', this.stopDrawing.bind(this));
        this.signaturePad.nativeElement.addEventListener('mouseleave', this.stopDrawing.bind(this));
      }
    }
  }

  startDrawing(event: MouseEvent): void {
    if (!this.ctx) return;
    this.isDrawing = true;
    this.ctx.beginPath();
    this.ctx.moveTo(event.offsetX, event.offsetY);
  }

  draw(event: MouseEvent): void {
    if (!this.isDrawing || !this.ctx) return;
    this.ctx.lineTo(event.offsetX, event.offsetY);
    this.ctx.stroke();
  }

  stopDrawing(): void {
    this.isDrawing = false;
    if (this.ctx) this.ctx.closePath();
  }

  clearSignature(): void {
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.signaturePad.nativeElement.width, this.signaturePad.nativeElement.height);
    }
  }

  confirmSignature(): void {
    // Here you would typically send the signature data to the backend for storage
    if (this.signaturePad) {
      const signatureData = this.signaturePad.nativeElement.toDataURL('image/png');
      console.log('Signature Data:', signatureData);
      alert('Signature captured successfully!');
    }
  }
}

