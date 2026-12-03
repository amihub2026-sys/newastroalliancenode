import { Injectable, inject } from '@angular/core';
import {
  HttpClient,
  HttpHeaders
} from '@angular/common/http';

import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AppNotification {
  _id: string;

  recipientType: 'admin' | 'user';
  recipientId: string;

  type: string;
  title: string;
  message: string;

  profileCode?: string;
  targetUrl?: string;

  isRead: boolean;
  popupDismissed: boolean;

  createdAt: string;
}

export interface NotificationResponse {
  success: boolean;
  unreadCount: number;
  data: AppNotification[];
}

@Injectable({
  providedIn: 'root'
})
export class NotificationService {

  private readonly http = inject(HttpClient);

  private readonly apiUrl =
    `${environment.apiUrl}/notifications`;

  // ==========================================
  // ADMIN AUTH HEADERS
  // ==========================================

  private getAdminHeaders(): HttpHeaders {

    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('admin_token') || ''
        : '';

    return new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
  }

  // ==========================================
  // GET ADMIN NOTIFICATIONS
  // ==========================================

  getAdminNotifications():
    Observable<NotificationResponse> {

    return this.http.get<NotificationResponse>(
      `${this.apiUrl}/admin`,
      {
        headers: this.getAdminHeaders()
      }
    );
  }

  // ==========================================
  // MARK NOTIFICATION AS READ
  // ==========================================

  markAdminNotificationRead(
    notificationId: string
  ): Observable<any> {

    return this.http.patch(
      `${this.apiUrl}/admin/${notificationId}/read`,
      {},
      {
        headers: this.getAdminHeaders()
      }
    );
  }

  // ==========================================
  // DISMISS SNACKBAR ONLY
  // KEEP BELL NOTIFICATION
  // ==========================================

  dismissAdminNotification(
    notificationId: string
  ): Observable<any> {

    return this.http.patch(
      `${this.apiUrl}/admin/${notificationId}/dismiss`,
      {},
      {
        headers: this.getAdminHeaders()
      }
    );
  }

}