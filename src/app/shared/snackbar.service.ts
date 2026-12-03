
import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

// ==========================================
// SNACKBAR TYPES
// ==========================================

export type SnackbarType =
  | 'success'
  | 'error'
  | 'warning'
  | 'info';

// ==========================================
// SNACKBAR DATA
// ==========================================

export interface SnackbarData {
  message: string;
  type: SnackbarType;
  title?: string;

  // Runs only when the user clicks X.
  // Used to update MongoDB popupDismissed.
  onClose?: () => void;
}

// ==========================================
// GLOBAL SNACKBAR SERVICE
// ==========================================

@Injectable({
  providedIn: 'root'
})
export class SnackbarService {

  private readonly snackbarSubject =
    new Subject<SnackbarData | null>();

  readonly snackbar$ =
    this.snackbarSubject.asObservable();

  // ==========================================
  // SUCCESS MESSAGE
  // ==========================================

  success(
    message: string,
    title?: string,
    onClose?: () => void
  ): void {
    this.show(message, 'success', title, onClose);
  }

  // ==========================================
  // ERROR MESSAGE
  // ==========================================

  error(
    message: string,
    title?: string,
    onClose?: () => void
  ): void {
    this.show(message, 'error', title, onClose);
  }

  // ==========================================
  // WARNING MESSAGE
  // ==========================================

  warning(
    message: string,
    title?: string,
    onClose?: () => void
  ): void {
    this.show(message, 'warning', title, onClose);
  }

  // ==========================================
  // INFORMATION MESSAGE
  // ==========================================

  info(
    message: string,
    title?: string,
    onClose?: () => void
  ): void {
    this.show(message, 'info', title, onClose);
  }

  // ==========================================
  // SHOW SNACKBAR
  // ==========================================

  show(
    message: string,
    type: SnackbarType = 'info',
    title?: string,
    onClose?: () => void
  ): void {

    this.snackbarSubject.next({
      message,
      type,
      title,
      onClose
    });
  }

  // ==========================================
  // DISMISS CURRENT SNACKBAR
  // ==========================================

  dismiss(): void {
    this.snackbarSubject.next(null);
  }

}
