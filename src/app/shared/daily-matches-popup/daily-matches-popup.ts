
import {
  Component,
  EventEmitter,
  Input,
  Output
} from '@angular/core';

import { CommonModule } from '@angular/common';

export interface DailyMatchProfile {
  profileCode: string;
  name: string;
  age: number;
  city: string;
  profession: string;
  image: string;
}

@Component({
  selector: 'app-daily-matches-popup',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './daily-matches-popup.html',
  
styleUrls: [
  './daily-matches-popup.scss',
  './daily-matches-popup.responsive.scss'
]

})
export class DailyMatchesPopup {

  @Input() profiles: DailyMatchProfile[] = [];

  @Output() closed = new EventEmitter<void>();
  @Output() profileSelected = new EventEmitter<string>();

  currentIndex = 0;
  private touchStartX = 0;

  get currentProfile(): DailyMatchProfile | null {
    return this.profiles[this.currentIndex] || null;
  }

  get totalProfiles(): number {
    return this.profiles.length;
  }

  next(): void {
    if (this.currentIndex < this.totalProfiles - 1) {
      this.currentIndex++;
    }
  }

  previous(): void {
    if (this.currentIndex > 0) {
      this.currentIndex--;
    }
  }

  viewProfile(): void {
    if (!this.currentProfile) return;

    this.profileSelected.emit(
      this.currentProfile.profileCode
    );
  }

  closePopup(): void {
    this.closed.emit();
  }

  onTouchStart(event: TouchEvent): void {
    this.touchStartX =
      event.changedTouches[0]?.screenX ?? 0;
  }

  onTouchEnd(event: TouchEvent): void {
    const endX =
      event.changedTouches[0]?.screenX ?? 0;

    const difference = endX - this.touchStartX;

    if (difference > 60) {
      this.previous();
    }

    if (difference < -60) {
      this.next();
    }
  }
}
