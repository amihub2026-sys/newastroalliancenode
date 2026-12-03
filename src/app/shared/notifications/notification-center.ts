
import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  PLATFORM_ID
} from '@angular/core';

import {
  CommonModule,
  isPlatformBrowser
} from '@angular/common';

import { Router } from '@angular/router';

import {
  Subscription,
  timer,
  of
} from 'rxjs';

import {
  exhaustMap,
  catchError
} from 'rxjs/operators';

import {
  NotificationService,
  AppNotification
} from './notification.service';

import {
  NotificationSoundService
} from './notification-sound.service';

import {
  SnackbarService
} from '../snackbar.service';

@Component({
  selector: 'app-notification-center',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './notification-center.html',
  styleUrl: './notification-center.scss'
})
export class NotificationCenter
  implements OnInit, OnDestroy {

  private readonly notificationService =
    inject(NotificationService);

  private readonly notificationSound =
    inject(NotificationSoundService);

  private readonly snackbar =
    inject(SnackbarService);

  private readonly router =
    inject(Router);

  private readonly platformId =
    inject(PLATFORM_ID);

  notifications: AppNotification[] = [];

  unreadCount = 0;

  panelOpen = false;

  private pollingSub?: Subscription;

  // ==========================================
  // PREVENT REPEATED NOTIFICATION SOUNDS
  // ==========================================

  private readonly knownNotificationIds =
    new Set<string>();

  // ==========================================
  // PREVENT REPEATED SNACKBAR POPUPS
  // ==========================================

  private readonly queuedPopupIds =
    new Set<string>();

  private initialLoadCompleted = false;

  // ==========================================
  // INITIALIZE ADMIN NOTIFICATIONS
  // ==========================================

  ngOnInit(): void {

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    // Check notifications every 15 seconds

    this.pollingSub = timer(0, 15000)
      .pipe(
        exhaustMap(() =>
          this.notificationService
            .getAdminNotifications()
            .pipe(
              catchError(error => {

                console.error(
                  'Notification load error:',
                  error
                );

                return of(null);
              })
            )
        )
      )
      .subscribe(response => {

        if (!response?.success) {
          return;
        }

        const latestNotifications =
          response.data || [];

        // ======================================
        // CHECK SOUND WHEN ADMIN OPENS
        // ======================================

        if (!this.initialLoadCompleted) {

          // First successful API response after
          // Admin Panel opens.
          //
          // If registration or another notification
          // is unread and popup is not dismissed,
          // request one alert sound.

          const hasPendingNotifications =
            latestNotifications.some(item =>
              !item.isRead &&
              !item.popupDismissed
            );

          if (hasPendingNotifications) {

            this.notificationSound.play();

            console.log(
              'Admin opened with pending notifications'
            );
          }

        } else {

          // ======================================
          // DETECT NOTIFICATIONS WHILE ADMIN ONLINE
          // ======================================

          const newNotifications =
            latestNotifications.filter(item =>
              !this.knownNotificationIds.has(item._id) &&
              !item.isRead &&
              !item.popupDismissed
            );

          if (newNotifications.length > 0) {

            // Play only once per polling response,
            // even if several new notifications arrived.

            this.notificationSound.play();

            console.log(
              'New Admin notifications:',
              newNotifications.length
            );
          }
        }

        // ======================================
        // REMEMBER NOTIFICATION IDS
        // ======================================

        for (const item of latestNotifications) {

          this.knownNotificationIds.add(
            item._id
          );
        }

        // Prevent repeating initial-load sound
        // during subsequent polling requests.

        this.initialLoadCompleted = true;

        // ======================================
        // UPDATE NOTIFICATION BELL
        // ======================================

        this.notifications =
          latestNotifications;

        this.unreadCount =
          response.unreadCount ?? 0;

        // ======================================
        // DISPLAY PENDING SNACKBARS
        // ======================================

        // Show oldest undismissed notification first.
        // Snackbar remains visible until Admin clicks X.

        const pendingPopups = [
          ...latestNotifications
        ]
          .reverse()
          .filter(item =>
            !item.popupDismissed &&
            !this.queuedPopupIds.has(item._id)
          );

        for (const item of pendingPopups) {

          this.showNotificationPopup(item);
        }
      });
  }

  // ==========================================
  // SHOW PERSISTENT SNACKBAR
  // ==========================================

  private showNotificationPopup(
    item: AppNotification
  ): void {

    if (this.queuedPopupIds.has(item._id)) {
      return;
    }

    this.queuedPopupIds.add(item._id);

    this.snackbar.info(
      item.message,
      item.title,

      // Runs only when Admin clicks X

      () => {

        this.notificationService
          .dismissAdminNotification(item._id)
          .subscribe({

            next: () => {

              item.popupDismissed = true;

              const existing =
                this.notifications.find(
                  notification =>
                    notification._id === item._id
                );

              if (existing) {

                existing.popupDismissed = true;
              }

              console.log(
                'Notification popup dismissed:',
                item._id
              );
            },

            error: error => {

              console.error(
                'Failed to dismiss notification:',
                error
              );
            }
          });
      }
    );
  }

  // ==========================================
  // OPEN / CLOSE NOTIFICATION BELL
  // ==========================================

  togglePanel(): void {

    // Silently enable browser audio.
    // No separate test sound.

    this.notificationSound.unlock();

    this.panelOpen = !this.panelOpen;
  }

  // ==========================================
  // OPEN NOTIFICATION
  // ==========================================

  openNotification(
    item: AppNotification
  ): void {

    // ======================================
    // MARK NOTIFICATION AS READ
    // ======================================

    if (!item.isRead) {

      this.notificationService
        .markAdminNotificationRead(item._id)
        .subscribe({

          next: () => {

            item.isRead = true;

            this.unreadCount = Math.max(
              0,
              this.unreadCount - 1
            );
          },

          error: error => {

            console.error(
              'Mark notification read error:',
              error
            );
          }
        });
    }

    // Close dropdown
    this.panelOpen = false;

    // ======================================
    // NOTIFICATION NAVIGATION
    // ======================================

    const targetUrl =
      item.targetUrl?.trim() ||
      (
        item.type === 'new_registration'
          ? '/admin/profiles'
          : ''
      );

    // ======================================
    // ALLOW INTERNAL ADMIN ROUTES ONLY
    // ======================================

    if (
      targetUrl === '/admin' ||
      targetUrl.startsWith('/admin/')
    ) {

      void this.router.navigateByUrl(
        targetUrl
      );
    }
  }

  // ==========================================
  // CLEANUP
  // ==========================================

  ngOnDestroy(): void {

    this.pollingSub?.unsubscribe();
  }
}
