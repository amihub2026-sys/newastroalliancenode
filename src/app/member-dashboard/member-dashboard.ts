
import { CommonModule } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  inject
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timeout } from 'rxjs';

import { environment } from '../../environments/environment';
import { LanguageService } from '../core/services/language.service';
import {
  PublicProfile,
  toPublicProfile
} from '../free-search/models/search.models';

interface DashboardMember {
  fullName?: string;
  gender?: string;
  location?: string;
  profile_code?: string;
}

@Component({
  selector: 'app-member-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink
  ],
  templateUrl: './member-dashboard.html',
  styleUrls: [
    './member-dashboard.scss',
    './member-dashboard.responsive.scss'
  ]
})
export class MemberDashboard implements OnInit {

  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly language = inject(LanguageService);

  private readonly apiOrigin =
    environment.apiUrl.replace(/\/api\/?$/, '');

  // ================================
  // MEMBER DETAILS
  // ================================

  currentUser: DashboardMember = {};

  // ================================
  // PROFILE DATA
  // ================================

  // Retained for future Daily Matches popup.
  recommended: PublicProfile[] = [];

  recentlyJoined: PublicProfile[] = [];
  nearby: PublicProfile[] = [];

  loading = true;
  error = false;

  // ================================
  // MEMBERSHIP
  // ================================

  activeMembership: {
    en: string;
    ta: string;
    expiry: string;
  } | null = null;

  // ================================
  // LANGUAGE
  // ================================

  get lang() {
    return this.language.currentLang;
  }

  t(en: string, ta: string): string {
    return this.lang === 'ta' ? ta : en;
  }

  get name(): string {
    return this.currentUser.fullName ||
      this.t('Member', 'உறுப்பினர்');
  }

  // ================================
  // GENDER NORMALIZATION
  // ================================

  private genderKind(
    input: string
  ): 'male' | 'female' | '' {

    const value = String(input || '')
      .trim()
      .toLowerCase();

    if (
      [
        'female',
        'woman',
        'bride',
        'பெண்',
        'மணமகள்'
      ].includes(value)
    ) {
      return 'female';
    }

    if (
      [
        'male',
        'man',
        'groom',
        'ஆண்',
        'மணமகன்'
      ].includes(value)
    ) {
      return 'male';
    }

    return '';
  }

  // ================================
  // INITIALIZATION
  // ================================

  ngOnInit(): void {

    if (typeof localStorage !== 'undefined') {

      try {
        this.currentUser = JSON.parse(
          localStorage.getItem('matrimony_user') || '{}'
        ) || {};
      } catch {
        this.currentUser = {};
      }

    }

    this.loadMatches();
    this.loadMembership();
  }

  // ================================
  // LOAD MEMBERSHIP
  // ================================

  /**
   * Display only backend-confirmed membership.
   * Selecting a plan does not activate membership.
   */
  private loadMembership(): void {

    if (typeof localStorage === 'undefined') {
      return;
    }

    let userId = '';

    try {
      const user = JSON.parse(
        localStorage.getItem('matrimony_user') || '{}'
      );

      userId = String(
        user.user_id ||
        user._id ||
        user.id ||
        ''
      ).trim();

    } catch {
      return;
    }

    if (!/^[0-9a-fA-F]{24}$/.test(userId)) {
      return;
    }

    this.http.get<{
      success?: boolean;
      data?: {
        plan_name?: string;
        plan_name_ta?: string;
        end_date?: string;
        is_active?: boolean;
      };
    }>(
      `${environment.apiUrl}/subscription/user/${encodeURIComponent(userId)}`
    )
    .pipe(
      timeout(7000),
      takeUntilDestroyed(this.destroyRef)
    )
    .subscribe({

      next: response => {

        const data = response?.data;

        if (
          response?.success &&
          data &&
          data.is_active === true &&
          (
            !data.end_date ||
            Date.parse(data.end_date) > Date.now()
          )
        ) {

          this.activeMembership = {
            en: String(
              data.plan_name || 'Active membership'
            ),
            ta: String(
              data.plan_name_ta ||
              data.plan_name ||
              'செயலில் உள்ள திட்டம்'
            ),
            expiry: String(
              data.end_date || ''
            )
          };

        }
      },

      error: () => {
        // Keep basic dashboard working
        // even if subscription API is slow.
      }

    });
  }

  // ================================
  // PREPARE MATCHING PROFILES
  // ================================

  /**
   * This logic is preserved for:
   *
   * 1. Newly Joined
   * 2. Nearby Matches
   * 3. Future Daily Matches popup
   */

  private setMatches(
    profiles: PublicProfile[]
  ): void {

    const member = this.currentUser;

    const own = this.genderKind(
      member.gender || ''
    );

    const required =
      own === 'male'
        ? 'female'
        : own === 'female'
          ? 'male'
          : '';

    // Only eligible opposite-gender profiles.

    const eligible = required
      ? profiles.filter(p =>
          this.genderKind(p.gender) === required &&
          p.code !== member.profile_code
        )
      : [];

    // Member's city.

    const city = String(
      member.location || ''
    ).trim().toLowerCase();

    // Daily deterministic ordering.

    const date = new Date()
      .toISOString()
      .slice(0, 10);

    const seed =
      `${date}|${member.profile_code || member.fullName || ''}`;

    const hash = (s: string): number =>
      Array.from(s).reduce(
        (h, ch) =>
          Math.imul(h, 31) + ch.charCodeAt(0) | 0,
        0
      );

    // ================================
    // DAILY MATCHES
    // Reserved for future popup
    // ================================

    this.recommended = [...eligible]
      .sort((a, b) => {

        const am =
          city &&
          a.city.trim().toLowerCase() === city
            ? 1
            : 0;

        const bm =
          city &&
          b.city.trim().toLowerCase() === city
            ? 1
            : 0;

        if (am !== bm) {
          return bm - am;
        }

        return (
          (hash(seed + a.code) >>> 0) -
          (hash(seed + b.code) >>> 0)
        );

      })
      .slice(0, 5);

    // ================================
    // NEWLY JOINED PROFILES
    // ================================

    this.recentlyJoined = [...eligible]
      .sort(
        (a, b) =>
          (Date.parse(b.updatedAt) || 0) -
          (Date.parse(a.updatedAt) || 0)
      )
      .slice(0, 5);

    // ================================
    // NEARBY MATCHES
    // ================================

    this.nearby = city
      ? eligible
          .filter(
            p =>
              p.city.trim().toLowerCase() === city
          )
          .slice(0, 5)
      : [];

  }

  // ================================
  // LOAD APPROVED PROFILES
  // ================================

  loadMatches(): void {

    this.loading = true;
    this.error = false;

    this.http.get<any>(
      `${environment.apiUrl}/profile`
    )
    .pipe(
      timeout({ first: 12_000 }),
      takeUntilDestroyed(this.destroyRef)
    )
    .subscribe({

      next: res => {

        const raw: unknown[] =
          Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res?.profiles)
              ? res.profiles
              : [];

        const profiles = raw
          .map(
            x => toPublicProfile(
              x,
              this.apiOrigin
            )
          )
          .filter(
            (x): x is PublicProfile => !!x
          );

        this.setMatches(profiles);

        this.loading = false;
      },

      error: () => {

        this.error = true;
        this.loading = false;

      }

    });

  }

}
