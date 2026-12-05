
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { timeout } from 'rxjs';

import { AuthService } from '../services/auth.service';
import { environment } from '../../environments/environment';

interface Community {
  _id: string;
  nameEn: string;
  nameTa: string;
}

interface CommunityGenderCount {
  boys: number;
  girls: number;
}

@Component({
  selector: 'app-other-community-profiles',
  standalone: true,

  imports: [
    CommonModule,
    RouterLink
  ],

  templateUrl: './other-community-profiles.html',

  styleUrls: [
    './other-community-profiles.scss',
    './other-community-profiles.responsive.scss'
  ]
})
export class OtherCommunityProfiles implements OnInit {

  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  communities: Community[] = [];

  genderCounts: Record<
    string,
    CommunityGenderCount
  > = {};

  memberGender: 'male' | 'female' | '' = '';

  isLoading = true;
  isLoadingGender = true;
  errorMessage = '';
  genderErrorMessage = '';

  ngOnInit(): void {
    this.loadCommunities();
    this.loadGenderCounts();
    this.loadMemberGender();
  }

  // ==========================================
  // NORMALIZE COMMUNITY NAME
  // ==========================================

  private normalizeCommunityName(
    value: string
  ): string {
    return String(value || '')
      .normalize('NFKC')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();
  }

  // ==========================================
  // GET LOGGED-IN MEMBER GENDER
  // ==========================================

  loadMemberGender(): void {

    this.isLoadingGender = true;
    this.memberGender = '';
    this.genderErrorMessage = '';

    this.auth.getUserFlowStatus()
      .pipe(timeout(8000))
      .subscribe({

        next: (response: any) => {

          const gender = String(
            response?.data?.gender || ''
          ).trim().toLowerCase();

          if (
            response?.success === true &&
            (gender === 'male' || gender === 'ஆண்')
          ) {
            this.memberGender = 'male';

          } else if (
            response?.success === true &&
            (gender === 'female' || gender === 'பெண்')
          ) {
            this.memberGender = 'female';

          } else {
            this.memberGender = '';
            this.genderErrorMessage =
              'Unable to identify member gender.';
          }

          this.isLoadingGender = false;
          this.cdr.detectChanges();
        },

        error: (error) => {

          console.error(
            'Member gender loading error:',
            error
          );

          this.memberGender = '';
          this.genderErrorMessage =
            'Unable to load member details. Please try again.';

          this.isLoadingGender = false;
          this.cdr.detectChanges();
        }
      });
  }

  // ==========================================
  // LOAD COMMUNITY MASTERS
  // ==========================================

  loadCommunities(): void {

    this.isLoading = true;
    this.errorMessage = '';

    const url =
      `${environment.apiUrl}/masters/castes`;

    this.http.get<{
      success: boolean;
      data: Community[];
    }>(url).subscribe({

      next: (response) => {

        if (!response.success) {
          this.communities = [];
          this.errorMessage =
            'Unable to load communities.';
        } else {
          this.communities =
            Array.isArray(response.data)
              ? response.data.filter(
                  community =>
                    !!community.nameEn?.trim()
                )
              : [];
        }

        this.isLoading = false;
        this.cdr.detectChanges();
      },

      error: (error) => {

        console.error(
          'Community loading error:',
          error
        );

        this.communities = [];
        this.errorMessage =
          'Unable to load communities. Please try again.';

        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  // ==========================================
  // LOAD BOYS AND GIRLS COUNTS
  // ==========================================

  loadGenderCounts(): void {

    const url =
      `${environment.apiUrl}/profile/community-counts`;

    this.http.get<{
      success: boolean;
      genderCounts: Record<
        string,
        CommunityGenderCount
      >;
    }>(url).subscribe({

      next: (response) => {

        this.genderCounts =
          response.success
            ? response.genderCounts || {}
            : {};

        this.cdr.detectChanges();
      },

      error: (error) => {

        console.error(
          'Community gender counts error:',
          error
        );

        this.genderCounts = {};
        this.cdr.detectChanges();
      }
    });
  }

  // ==========================================
  // BOYS COUNT
  // ==========================================

  getBoysCount(name: string): number {

    const key =
      this.normalizeCommunityName(name);

    return this.genderCounts[key]?.boys ?? 0;
  }

  // ==========================================
  // GIRLS COUNT
  // ==========================================

  getGirlsCount(name: string): number {

    const key =
      this.normalizeCommunityName(name);

    return this.genderCounts[key]?.girls ?? 0;
  }
}
