
import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnInit,
  PLATFORM_ID,
  inject
} from '@angular/core';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpBackend } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  debounceTime,
  finalize,
  Subject,
  timeout
} from 'rxjs';

import { environment } from '../../environments/environment';
import { LanguageService } from '../core/services/language.service';
import { PublicSearchFilters } from './search-filters/search-filters';
import { PublicCard } from '../shared/public-card/public-card';

import {
  EMPTY_FILTERS,
  FilterOptions,
  PublicProfile,
  SearchFilters,
  countFilters,
  makeOptions,
  matchesProfile,
  toPublicProfile
} from './models/search.models';

@Component({
  selector: 'app-free-search',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    PublicSearchFilters,
    PublicCard
  ],
 templateUrl: './free-search.html',
styleUrls: [
  './free-search.scss',
  './free-search.responsive.scss'
],
changeDetection: ChangeDetectionStrategy.Default
})
export class FreeSearch implements OnInit {
// ==========================================
// KEEP PROFILES WHEN RETURNING FROM BIODATA
// ==========================================

private static cachedProfiles: PublicProfile[] | null = null;

private static cachedAt = 0;

private readonly cacheMaxAgeMs = 5 * 60 * 1000;
  private readonly http = inject(HttpClient);

  // Public profile requests do not need login headers.
  private readonly publicHttp = new HttpClient(
    inject(HttpBackend)
  );

  private readonly cdr = inject(ChangeDetectorRef);
  private readonly language = inject(LanguageService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly searchChanges = new Subject<void>();

  private readonly apiOrigin =
    environment.apiUrl.replace(/\/api\/?$/, '');

  // ==========================================
  // PAGINATION
  // ==========================================

readonly pageSize = 12;


// Pagination current page
currentPage = 1;

// Total pages based on matching profiles
get totalPages(): number {
  return Math.ceil(this.results.length / this.pageSize);
}
// ==========================================
// PAGINATION PAGE NUMBERS
// ==========================================

get pageNumbers(): number[] {
  const total = this.totalPages;

  const start = Math.max(
    1,
    Math.min(this.currentPage - 2, total - 4)
  );

  const end = Math.min(total, start + 4);

  return Array.from(
    { length: Math.max(0, end - start + 1) },
    (_, i) => start + i
  );
}
// ==========================================
// PAGINATION NAVIGATION
// ==========================================

goToPage(page: number): void {
  if (
    page < 1 ||
    page > this.totalPages ||
    page === this.currentPage
  ) {
    return;
  }

  this.currentPage = page;

  // Save selected page and filters
  this.persistState();

  // Scroll to the profiles heading
  if (isPlatformBrowser(this.platformId)) {
    setTimeout(() => {
      document.querySelector('.result-heading')
        ?.scrollIntoView({
          behavior: 'auto',
          block: 'start'
        });
    }, 0);
  }

  this.cdr.markForCheck();
}
  // ==========================================
  // INFINITE SCROLL — AUTO LOAD 12 PROFILES
  // ==========================================



get visibleResults(): PublicProfile[] {
  const start = (this.currentPage - 1) * this.pageSize;

  return this.results.slice(
    start,
    start + this.pageSize
  );
}


  // ==========================================
  // PROFILE DATA
  // ==========================================

  readonly initialOptions = makeOptions([]);

  options: FilterOptions = this.initialOptions;

  profiles: PublicProfile[] = [];
  results: PublicProfile[] = [];

  filters: SearchFilters = {
    ...EMPTY_FILTERS
  };

  loading = true;
  error = false;

  search = '';

  sortBy: 'recent' | 'ageAsc' | 'ageDesc' = 'recent';

  mobileFilterOpen = false;
  hasHeights = false;

  // ==========================================
  // LANGUAGE
  // ==========================================

  get lang(): 'en' | 'ta' {
    return this.language.currentLang;
  }

  text(en: string, ta: string): string {
    return this.lang === 'ta' ? ta : en;
  }

  get activeFilters(): number {
    return (
      countFilters(this.filters) +
      (this.search.trim() ? 1 : 0)
    );
  }

  // ==========================================
  // MEMBER PROFILE MATCHING
  // ==========================================

  memberGender = '';
  memberReligion = '';
  memberCaste = '';
  memberUserId = '';
  memberProfileId = '';

  // ==========================================
  // INITIALIZATION
  // ==========================================


async ngOnInit(): Promise<void> {

  // Restore existing search state when returning
  // from a profile details page.
  const savedState =
    this.route.snapshot.queryParamMap.get('s');

  this.restoreState(savedState);

  // ==========================================
  // HOME COMMUNITY SELECTION FIX
  // ==========================================

  const selectedCaste = String(
    this.route.snapshot.queryParamMap.get('caste') || ''
  ).trim();

  // Apply caste selected from Home.
  // Do not override previously saved return filters.
  if (selectedCaste && !savedState) {

    this.filters = {
      ...EMPTY_FILTERS,
      caste: selectedCaste
    };

    
  }

  // ==========================================
  // EXISTING SEARCH FUNCTIONALITY
  // ==========================================

  this.searchChanges
    .pipe(
      debounceTime(250),
      takeUntilDestroyed(this.destroyRef)
    )
    .subscribe(() => {

      this.refresh();
      this.persistState();

    });

  // Load profiles with the selected caste filter.
  this.load();
}


  // ==========================================
  // RETURN STATE
  // ==========================================

 get returnState(): string {
  return JSON.stringify({
    filters: this.filters,
    q: this.search,
    sort: this.sortBy,
    page: this.currentPage,
    visible: this.currentPage * this.pageSize
  });
}
  private restoreState(raw: string | null): void {
    if (!raw || raw.length > 4500) {
      return;
    }

    try {
      const parsed: unknown = JSON.parse(raw);

      if (
        !parsed ||
        typeof parsed !== 'object'
      ) {
        return;
      }

      const state = parsed as Record<string, unknown>;

      if (
        state['filters'] &&
        typeof state['filters'] === 'object' &&
        !Array.isArray(state['filters'])
      ) {
        const incoming =
          state['filters'] as Record<string, unknown>;

        const next: SearchFilters = {
          ...EMPTY_FILTERS
        };

        for (
          const key of Object.keys(next) as
            (keyof SearchFilters)[]
        ) {
          const val = incoming[key];

          if (
            key === 'hobbies' ||
            key === 'sharedHobbiesOnly'
          ) {
            // Ignore old hobby filters from saved URLs.
            continue;
          } else if (
            key === 'photoOnly' ||
            key === 'noCastePreferenceOnly'
          ) {
            (
              next as unknown as Record<string, unknown>
            )[key] = val === true;
          } else if (typeof next[key] === 'string') {
            (
              next as unknown as Record<string, unknown>
            )[key] =
              typeof val === 'string'
                ? val.slice(0, 150)
                : '';
          } else {
            (
              next as unknown as Record<string, unknown>
            )[key] =
              typeof val === 'number' &&
              Number.isFinite(val)
                ? val
                : null;
          }
        }

        this.filters = next;
      }

      this.search =
        typeof state['q'] === 'string'
          ? state['q'].slice(0, 120)
          : '';

      const sort = state['sort'];

      if (
        sort === 'recent' ||
        sort === 'ageAsc' ||
        sort === 'ageDesc'
      ) {
        this.sortBy = sort;
      }

const page = state['page'];
const visible = state['visible'];

if (
  typeof page === 'number' &&
  Number.isInteger(page)
) {
  this.currentPage = Math.max(
    1,
    Math.min(1000, page)
  );
} else if (
  typeof visible === 'number' &&
  Number.isInteger(visible)
) {
  this.currentPage = Math.max(
    1,
    Math.ceil(visible / this.pageSize)
  );
}
    } catch {
      // Ignore invalid saved state.
    }
  }


private persistState(): void {
  // Keep the Free Search URL clean.
  // The existing returnState getter passes filters
  // to the profile card for Back navigation.

  if (this.route.snapshot.queryParamMap.has('s')) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { s: null },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }
}

  // ==========================================
  // LOAD APPROVED PROFILES
  // ==========================================

load(): void {

  // ==========================================
  // USE CACHED PROFILES WHEN RETURNING
  // ==========================================

  const cached = FreeSearch.cachedProfiles;

  if (
    cached !== null &&
    Date.now() - FreeSearch.cachedAt < this.cacheMaxAgeMs
  ) {

    this.profiles = cached;
    this.loading = false;
    this.error = false;

    // Preserve existing filter behavior
    const hasNoCastePreferenceData = this.profiles.some(
      profile =>
        typeof profile.noCastePreference === 'boolean'
    );

    if (
      !hasNoCastePreferenceData &&
      this.filters.noCastePreferenceOnly
    ) {
      this.filters = {
        ...this.filters,
        noCastePreferenceOnly: false
      };

      this.persistState();
    }

    this.options = makeOptions(this.profiles);

    this.hasHeights = this.profiles.some(
      p => p.heightCm !== null
    );

    // Restore previous page and search filters
    this.refresh(false);

    this.cdr.markForCheck();

    // Restore previous scroll position
    this.restoreScrollPosition();

    return;
  }

  // ==========================================
  // NORMAL API LOADING
  // ==========================================

  this.loading = true;
  this.error = false;
    this.publicHttp
      .get<unknown>(`${environment.apiUrl}/profile`)
      .pipe(
        timeout(30000),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.loading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: (response) => {
          const data = response as {
            data?: unknown;
            profiles?: unknown;
          };

          const raw = Array.isArray(data?.data)
            ? data.data
            : Array.isArray(data?.profiles)
              ? data.profiles
              : [];

          // The public mapper filters out profiles
          // that are not approved and published.
          this.profiles = raw
            .map(record =>
              toPublicProfile(
                record,
                this.apiOrigin
              )
            )
            .filter(
              (p): p is PublicProfile => p !== null
            );
// ==========================================
// SAVE PROFILES FOR FAST BACK NAVIGATION
// ==========================================

FreeSearch.cachedProfiles = this.profiles;
FreeSearch.cachedAt = Date.now();
          // Check whether the existing API provides
          // No Caste Preference information.
          const hasNoCastePreferenceData = this.profiles.some(
            profile =>
              typeof profile.noCastePreference === 'boolean'
          );

          // Disable the active preference filter if the
          // API does not provide the required information.
          if (
            !hasNoCastePreferenceData &&
            this.filters.noCastePreferenceOnly
          ) {
            this.filters = {
              ...this.filters,
              noCastePreferenceOnly: false
            };

            this.persistState();
          }

          this.options = makeOptions(this.profiles);

          this.hasHeights = this.profiles.some(
            p => p.heightCm !== null
          );

          // Preserve the restored visible count.
          this.refresh(false);

          this.cdr.markForCheck();
          this.restoreScrollPosition();
        },

        error: (err) => {
          console.error(
            'Unable to load public profiles:',
            err
          );

          this.error = true;
          this.profiles = [];
          this.results = [];
          this.options = makeOptions([]);

          this.cdr.markForCheck();
        }
      });
  }

  // ==========================================
  // RESTORE SEARCH SCROLL POSITION
  // ==========================================

  private restoreScrollPosition(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    try {
      const saved = Number(
        sessionStorage.getItem('astro_search_scroll')
      );

      sessionStorage.removeItem('astro_search_scroll');

      if (
        Number.isFinite(saved) &&
        saved > 0
      ) {
        setTimeout(() => {
          window.scrollTo({
            top: saved,
            behavior: 'auto'
          });
        }, 120);
      }
    } catch {
      // Ignore restricted session storage.
    }
  }

  // ==========================================
  // SEARCH AND SORTING
  // ==========================================

  onSearchChange(): void {
    this.searchChanges.next();
  }

  onSortChange(): void {
    this.refresh();
    this.persistState();
  }

  changeFilters(next: SearchFilters): void {
    this.filters = {
      ...next
    };

    this.refresh();
    this.persistState();
  }

  private refresh(resetPage = true): void {
    const items = this.profiles.filter(
      p => matchesProfile(
        p,
        this.filters,
        this.search,
        null
      )
    );

    this.results = [...items].sort((a, b) => {
      switch (this.sortBy) {
        case 'ageAsc':
          return (
            (a.age ?? 999) -
            (b.age ?? 999)
          );

        case 'ageDesc':
          return (
            (b.age ?? 0) -
            (a.age ?? 0)
          );

        default:
          return (
            (Date.parse(b.updatedAt) || 0) -
            (Date.parse(a.updatedAt) || 0)
          );
      }
    });

    // Reset pagination only when filters or
    // sorting change, not on Show More.
   if (resetPage) {
  this.currentPage = 1;
} else {
  this.currentPage = Math.max(
    1,
    Math.min(this.currentPage, Math.max(1, this.totalPages))
  );
}

    this.cdr.markForCheck();
  }

  // ==========================================
  // RESET ALL FILTERS
  // ==========================================

  reset(): void {
    this.search = '';
    this.sortBy = 'recent';

    this.filters = {
      ...EMPTY_FILTERS
    };

    this.refresh();
    this.persistState();
  }
}
