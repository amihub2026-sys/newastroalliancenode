
import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  Component,
  Input,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  ChangeDetectorRef,
  inject
} from '@angular/core';

import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { finalize, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';

import {
  PublicProfile,
  toPublicProfile
} from '../../free-search/models/search.models';

import { LanguageService } from '../../core/services/language.service';
import { AuthService } from '../../services/auth.service';
@Component({
  selector: 'app-home-discovery',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './home-discovery.html',
  styleUrls: [
    './home-discovery.scss',
    './home-discovery.responsive.scss'
  ]
})
export class HomeDiscovery implements OnInit, OnDestroy {

  @Input() mode: 'recent' | 'recommended' = 'recent';

@Input() memberCaste = '';


  private readonly cdr = inject(ChangeDetectorRef);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly language = inject(LanguageService);
readonly auth = inject(AuthService);
  private readonly isBrowser = isPlatformBrowser(
    inject(PLATFORM_ID)
  );

  readonly origin = environment.apiUrl.replace(/\/api\/?$/, '');

  profiles: PublicProfile[] = [];

  loading = true;
  error = false;

  activeProfileIndex = 0;

  genderFilter: 'all' | 'female' | 'male' = 'all';
loggedInGender: 'male' | 'female' | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  private touchX = 0;
  private touchY = 0;
  private touchSwiped = false;
  private paused = false;

  // ==========================================
  // LANGUAGE
  // ==========================================

  get lang(): 'en' | 'ta' {
    return this.language.currentLang;
  }

  t(en: string, ta: string): string {
    return this.lang === 'ta' ? ta : en;
  }

  // ==========================================
  // SECTION TITLES
  // ==========================================


get sectionTitle(): string {
  if (this.mode === 'recent') {
    return this.t(
      'Recently Approved Profiles',
      'சமீபத்தில் அங்கீகரிக்கப்பட்ட சுயவிவரங்கள்'
    );
  }

  if (this.auth.isLoggedIn()) {
    return this.t(
      'Profiles From Your Community',
      'உங்கள் சமூகத்தைச் சேர்ந்த வரன்கள்'
    );
  }

  return this.t(
    'More Profiles You May Like',
    'உங்களுக்கான மேலும் வரன்கள்'
  );
}


  get headingId(): string {
    return this.mode === 'recent'
      ? 'recent-profiles-title'
      : 'recommended-profiles-title';
  }

  // ==========================================
  // PROFILE FILTERING
  // ==========================================


get carouselProfiles(): PublicProfile[] {

  // Separate women and men from approved profiles.
  const women = this.profiles.filter(p => {
    const gender = String(p.gender || '')
      .trim()
      .toLowerCase();

    return [
      'female',
      'woman',
      'bride',
      'பெண்',
      'மணமகள்'
    ].includes(gender);
  });

  const men = this.profiles.filter(p => {
    const gender = String(p.gender || '')
      .trim()
      .toLowerCase();

    return [
      'male',
      'man',
      'groom',
      'ஆண்',
      'மணமகன்'
    ].includes(gender);
  });

  // =====================================
  // AFTER LOGIN - OPPOSITE GENDER ONLY
  // =====================================

  if (this.auth.isLoggedIn()) {

    // Hide profiles until gender is verified.
    if (!this.loggedInGender) {
      return [];
    }

    const matchingProfiles =
      this.loggedInGender === 'male'
        ? women
        : men;

    // SAME CASTE ONLY — RECOMMENDED SECTION
    if (this.mode === 'recommended') {

      const memberCaste = String(this.memberCaste || '')
        .normalize('NFKC')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();

      // Do not show unrelated profiles
      // while the member's caste is loading.
      if (!memberCaste) {
        return [];
      }

      return matchingProfiles
        .filter(profile => {
          const profileCaste = String(profile.caste || '')
            .normalize('NFKC')
            .trim()
            .replace(/\s+/g, ' ')
            .toLowerCase();

          return profileCaste === memberCaste;
        
})
.sort((a, b) => {
  const aHasPhoto = Boolean(a.image?.trim());
  const bHasPhoto = Boolean(b.image?.trim());

  return Number(bHasPhoto) - Number(aHasPhoto);
})
.slice(0, 5);

    }


    // Recent: first 10 opposite-gender profiles.
    // Recommended: next 10 opposite-gender profiles.
    const start = this.mode === 'recent' ? 0 : 10;

    return matchingProfiles.slice(start, start + 10);
  }

  // =====================================
  // BEFORE LOGIN - BALANCED PROFILES
  // =====================================

  const start = this.mode === 'recent' ? 0 : 5;

  const selectedWomen = women.slice(start, start + 5);
  const selectedMen = men.slice(start, start + 5);

  // Gender filters for guests.
  if (this.mode === 'recent') {
    if (this.genderFilter === 'female') {
      return selectedWomen;
    }

    if (this.genderFilter === 'male') {
      return selectedMen;
    }
  }

  // Alternate five women and five men.
  const balanced: PublicProfile[] = [];

  for (let i = 0; i < 5; i++) {
    if (selectedWomen[i]) {
      balanced.push(selectedWomen[i]);
    }

    if (selectedMen[i]) {
      balanced.push(selectedMen[i]);
    }
  }

  return balanced;
}
get displayedProfiles(): PublicProfile[] {
  if (this.isBrowser && window.innerWidth > 880) {
    return this.carouselProfiles.slice(0, 5);
  }

  return this.carouselProfiles;
}
  get total(): number {
    return this.carouselProfiles.length;
  }

  // ==========================================
  // LIFECYCLE
  // ==========================================

ngOnInit(): void {
  this.load();

  if (this.auth.isLoggedIn()) {
    this.auth.getUserFlowStatus(true).subscribe({
      next: (response: any) => {
        const gender = String(response?.data?.gender || '')
          .trim()
          .toLowerCase();

        if (['male', 'man', 'groom', 'ஆண்', 'மணமகன்'].includes(gender)) {
          this.loggedInGender = 'male';
        } else if (['female', 'woman', 'bride', 'பெண்', 'மணமகள்'].includes(gender)) {
          this.loggedInGender = 'female';
        } else {
          this.loggedInGender = null;
        }

        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Unable to load member gender:', error);
        this.loggedInGender = null;
        this.cdr.markForCheck();
      }
    });
  }
}

  ngOnDestroy(): void {
    this.stop();
  }

  // ==========================================
  // LOAD APPROVED PROFILES
  // ==========================================

  load(): void {

    this.loading = true;
    this.error = false;

    const url = `${environment.apiUrl}/profile`;

    this.http.get<{
      success: boolean;
      data: any[];
    }>(url)
      .pipe(
        timeout(15000),

        finalize(() => {
          this.loading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: (response) => {

          console.log(
            'Home discovery API response:',
            response
          );

          const data = Array.isArray(response?.data)
            ? response.data
            : [];

          // Convert backend profiles into the
          // existing PublicProfile card format.
          
        
this.profiles = data
  .filter((item: any) => {
    // Only profiles with an uploaded photo
    const photo = String(
      item.profile_image_url ||
      item.media?.profileImage ||
      item.media?.profileImageUrl ||
      ''
    ).trim();


return photo.length > 0 ||
  (this.mode === 'recommended' && this.auth.isLoggedIn());


  })
  .map((item: any): PublicProfile | null => {
    const profile = toPublicProfile(item, this.origin);

    if (!profile) return null;

    return profile;
  })
  .filter(
    (profile): profile is PublicProfile =>
      profile !== null
  );


          this.activeProfileIndex = 0;
          this.error = false;

          this.cdr.markForCheck();

          // Start mobile carousel after data arrives
          this.start();
        },

        error: (error) => {

          console.error(
            'Home discovery API error:',
            error
          );

          this.profiles = [];
          this.activeProfileIndex = 0;
          this.error = true;

          this.stop();
          this.cdr.markForCheck();
        }
      });
  }

  // ==========================================
  // GENDER FILTER
  // ==========================================

  setGender(
    value: 'all' | 'female' | 'male'
  ): void {

    this.genderFilter = value;
    this.activeProfileIndex = 0;

    this.start();
  }

  // ==========================================
  // PROFILE SLIDER
  // ==========================================

  setActiveProfile(index: number): void {

    if (!this.total) {
      return;
    }

    this.activeProfileIndex =
      (index + this.total) % this.total;

    this.start();
  }

  nextProfile(): void {
    this.setActiveProfile(
      this.activeProfileIndex + 1
    );
  }

  previousProfile(): void {
    this.setActiveProfile(
      this.activeProfileIndex - 1
    );
  }

  isNextProfile(index: number): boolean {
    return this.total > 1 &&
      index ===
      (this.activeProfileIndex + 1) % this.total;
  }

  isPreviousProfile(index: number): boolean {
    return this.total > 2 &&
      index ===
      (
        this.activeProfileIndex -
        1 +
        this.total
      ) % this.total;
  }

  pauseProfileSlider(): void {
    this.paused = true;
    this.stop();
  }

  resumeProfileSlider(): void {
    this.paused = false;
    this.start();
  }

  // ==========================================
  // AUTOPLAY
  // ==========================================

  private stop(): void {

    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private start(): void {

    this.stop();

    if (
      !this.isBrowser ||
      this.paused ||
      this.total < 2
    ) {
      return;
    }

    if (
      window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches
    ) {
      return;
    }

    // Desktop uses existing hover/card interaction
    if (window.innerWidth > 880) {
      return;
    }

    this.timer = setInterval(() => {

      if (document.hidden) {
        return;
      }

      this.activeProfileIndex =
        (this.activeProfileIndex + 1) %
        this.total;

      this.cdr.markForCheck();

    }, 5000);
  }

  // ==========================================
  // MOBILE TOUCH / SWIPE
  // ==========================================

  onProfileTouchStart(event: TouchEvent): void {

    const touch = event.changedTouches[0];

    if (!touch) return;

    this.touchX = touch.clientX;
    this.touchY = touch.clientY;
    this.touchSwiped = false;
  }

  onProfileTouchEnd(event: TouchEvent): void {

    const touch = event.changedTouches[0];

    if (!touch) return;

    const dx = touch.clientX - this.touchX;
    const dy = touch.clientY - this.touchY;

    if (
      Math.abs(dx) > 40 &&
      Math.abs(dx) > Math.abs(dy)
    ) {
      this.touchSwiped = true;

      if (dx < 0) {
        this.nextProfile();
      } else {
        this.previousProfile();
      }
    }
  }

  onProfileTouchCancel(): void {
    this.touchSwiped = false;
  }

  // ==========================================
  // PROFILE CARD CLICK
  // ==========================================

  onProfileCardClick(
    index: number,
    profile: PublicProfile
  ): void {

    if (this.touchSwiped) {
      this.touchSwiped = false;
      return;
    }

    if (
      this.isBrowser &&
      window.innerWidth <= 880
    ) {
     void this.router.navigate([
  this.auth.isLoggedIn() ? '/profile-view' : '/free-profile',
  profile.code
]);

      return;
    }

    this.setActiveProfile(index);
  }

  // ==========================================
  // FALLBACK IMAGES
  // ==========================================

 
getGenderFallback(p: PublicProfile): string {
  const gender = String(p.gender || '').trim().toLowerCase();

  if (['male', 'man', 'groom', 'ஆண்', 'மணமகன்'].includes(gender)) {
    return '/assets/men avathar.avif';
  }

  if (['female', 'woman', 'bride', 'பெண்', 'மணமகள்'].includes(gender)) {
    return '/assets/women avathar.avif';
  }

  return '';
}


  // ==========================================
  // PROFILE IMAGE URL
  // ==========================================

 
getProfilePhoto(p: PublicProfile): string {
  const image = String(p.image || '').trim();

  if (!image) {
    return this.getGenderFallback(p);
  }

  if (/^(https?:|data:|blob:)/i.test(image)) {
    return image;
  }

  if (image.startsWith('/assets/')) {
    return image;
  }

  if (image.startsWith('assets/')) {
    return `/${image}`;
  }

  return `${this.origin}/${image.replace(/^\/+/, '')}`;
}

onProfilePhotoError(
  event: Event,
  profile: PublicProfile
): void {

  const image = event.target as HTMLImageElement;

  // Stop repeated image errors
  image.onerror = null;

  // Show the existing male/female avatar
  // if the uploaded photo cannot load.
  const avatar = this.getGenderFallback(profile);

  if (avatar) {
    image.src = avatar;
  }
}







}
