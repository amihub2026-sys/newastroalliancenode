import {
  Component,
OnInit,
AfterViewInit,
OnDestroy,
  inject,
  PLATFORM_ID,
  ChangeDetectorRef,
  HostListener,
  CUSTOM_ELEMENTS_SCHEMA,
  ViewChild,
  ElementRef
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LanguageService } from '../core/services/language.service';
import { SnackbarService } from '../shared/snackbar.service';
import { ProfilesService } from '../services/profiles.service';
import { PublicCard } from '../shared/public-card/public-card';
import { PublicSearchFilters } from '../free-search/search-filters/search-filters';
import {
  EMPTY_FILTERS,
  makeOptions,
  toPublicProfile,
  type FilterOptions,
  type PublicProfile,
  type SearchFilters
} from '../free-search/models/search.models';
type TabType = 'browse' | 'liked' | 'likedMe';

interface LangText {
  en: string;
  ta: string;
}

interface ProfileItem {
  country: string;
noCastePreference: boolean | null;

childrenStatus: boolean | null;
secondMarriageReason: string;
  profileId: string;
  id: string;
  userId: string;
  dob?: string | null;
  name: LangText;
  age: number;
  religion: LangText;
  location: LangText;
  city: LangText;
  state: LangText;
  profession: LangText;
  education: LangText;
  maritalStatus: LangText;
  caste: LangText;
  gender: LangText;
  nakshatra: LangText;
  rasi: LangText;
  image: string;
  liked: boolean;
  latitude: number | null;
  longitude: number | null;
  distanceKm?: number | null;
}
@Component({
  selector: 'app-profiles',
  standalone: true,
imports: [
  CommonModule,
  FormsModule,
  PublicCard,
  PublicSearchFilters
],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './profiles.html',
  styleUrls: [
  './profiles.scss',
  './profiles.responsive.scss'
]
})
export class Profiles implements OnInit, AfterViewInit, OnDestroy {
    // Shared Free Search filter data for Find Your Match
  memberSearchFilters: SearchFilters = {
    ...EMPTY_FILTERS,
   
  };

  memberFilterOptions: FilterOptions = makeOptions([]);
  memberFilterProfiles: PublicProfile[] = [];
  app = inject(LanguageService);
  router = inject(Router);
  platformId = inject(PLATFORM_ID);
  cdr = inject(ChangeDetectorRef);
snackbar = inject(SnackbarService);
profilesService = inject(ProfilesService);
  isBrowser = isPlatformBrowser(this.platformId);

  activeTab: TabType = 'browse';
  isLoading = false;
  isRestoringCachedView = false;
  sidebarFilter = 'all';

remarriageReasonFilter: 'all' | 'divorced' | 'widowed' = 'all';

remarriageChildrenFilter: 'all' | 'yes' | 'no' = 'all';

ageFromOptions:number[] = [];

ageToOptions:number[] = [];
  radiusOptions = [5, 10, 25, 50, 100, 200];
educationOptions: LangText[] = [];
maritalStatusOptions: LangText[] = [];
stateOptions: LangText[] = [];
cityOptions: (LangText & { state: string })[] = [];
religionOptions: LangText[] = [];
casteOptions: (LangText & { religion: string })[] = [];
genderOptions: LangText[] = [];
professionOptions: LangText[] = [];
casteMap: Record<string, string> = {};
  
  mobileFilterOpen = false;
  @ViewChild('filterBar') filterBarRef?: ElementRef<HTMLDivElement>;

  userLat: number | null = null;
  userLng: number | null = null;
  geoLocationReady = false;
  geoLocationDenied = false;

  searchTerms = {
    ageFrom: '',
    ageTo: '',
    religion: '',
    caste: '',
    gender: '',
    maritalStatus: '',
    location: '',
    education: '',
    profession: '',
    state: '',
    radius: ''
  };

currentPlan = {
  name: 'No Active Plan',

  profileViewLimit: 0,
  profileViewsUsed: 0,

  contactLimit: 0,
  contactsUsed: 0,

  daysLeft: 0,
  expired: true
};

  currentSubscriptionId = '';
  currentPlanId = '';
private lastExpiryNotificationKey = '';
 profiles: ProfileItem[] = [];
 // Keep prepared profile cards in memory
// when navigating to biodata and back.

private static memberViewCache: {
  userId: string;
  token: string;
  profiles: ProfileItem[];
  filterProfiles: PublicProfile[];
  filterOptions: FilterOptions;

  userGender: string;
  userCaste: string;
  userRasi: string;
  userNakshatra: string;
  userLat: number | null;
  userLng: number | null;
} | null = null;
likedMeProfiles: ProfileItem[] = [];
likedProfilesCount = 0;
likedProfileIdSet = new Set<string>();

visibleProfileCount = 9;

// ==========================================
// AFTER LOGIN — 12 PROFILES PER PAGE
// ==========================================

readonly pageSize = 12;
currentPage = 1;

get totalPages(): number {
  return Math.ceil(
    this.filteredProfiles.length / this.pageSize
  );
}

get paginatedProfiles(): ProfileItem[] {
  const start = (this.currentPage - 1) * this.pageSize;

  return this.filteredProfiles.slice(
    start,
    start + this.pageSize
  );
}
get pageNumbers(): number[] {
  const total = this.totalPages;

  const start = Math.max(
    1,
    Math.min(this.currentPage - 2, total - 4)
  );

  const end = Math.min(total, start + 4);

  return Array.from(
    { length: Math.max(0, end - start + 1) },
    (_, index) => start + index
  );
}

goToPage(page: number): void {
  if (page < 1 || page > this.totalPages) return;

this.currentPage = page;

if (this.isBrowser) {
  sessionStorage.setItem(
    this.getUserStorageKey('astro_profiles_return_state'),
    this.returnState
  );
}

this.cdr.detectChanges();

  if (this.isBrowser) {
    document.querySelector('.member-results-heading')
      ?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
  }
}
// ==========================================
// REMEMBER PROFILES PAGE AND FILTERS
// ==========================================

get returnState(): string {
  return JSON.stringify({
    page: this.currentPage,
    filters: this.appliedFilters,
    memberFilters: this.memberSearchFilters,
    sidebar: this.sidebarFilter
  });
}
// ==========================================
// SAVE AFTER-LOGIN PROFILES SCROLL POSITION
// ==========================================

rememberProfilesScroll(): void {
  if (!this.isBrowser) return;

  sessionStorage.setItem(
    this.getUserStorageKey('astro_profiles_scroll'),
    String(window.scrollY)
  );

  sessionStorage.setItem(
    this.getUserStorageKey('astro_profiles_return_state'),
    this.returnState
  );
}
// ==========================================
// RESTORE AFTER-LOGIN SEARCH STATE
// ==========================================

private restoreReturnState(): void {
  if (!this.isBrowser) return;

const urlState =
  this.router.parseUrl(this.router.url).queryParams['s'];

const storedState = sessionStorage.getItem(
  this.getUserStorageKey('astro_profiles_return_state')
);

const savedState = urlState || storedState;

if (typeof savedState !== 'string' || !savedState) return;

  try {
    const state = JSON.parse(savedState);

    if (!state || typeof state !== 'object' || Array.isArray(state)) {
      return;
    }

    // Restore page number
    const page = Number(state.page);

    this.currentPage =
      Number.isSafeInteger(page) && page >= 1 ? page : 1;

    // Restore selected filters
    if (
      state.filters &&
      typeof state.filters === 'object' &&
      !Array.isArray(state.filters)
    ) {
      this.appliedFilters = {
        ...this.appliedFilters,
        ...state.filters
      };

      this.filters = { ...this.appliedFilters };
    }

    // Restore advanced search filters
    if (
      state.memberFilters &&
      typeof state.memberFilters === 'object' &&
      !Array.isArray(state.memberFilters)
    ) {
      this.memberSearchFilters = {
        ...EMPTY_FILTERS,
        ...state.memberFilters
      };
    }

    // Restore sidebar selection
    if (typeof state.sidebar === 'string' && state.sidebar) {
      this.sidebarFilter = state.sidebar;
    }

  } catch (error) {
    console.warn('Unable to restore Profiles search state', error);
  }
}
// ==========================================

visibleProfileTimer: any = null;
showProfileLoading = false;
private destroyed = false;
private pendingCachedScroll: number | null = null;
private startupProfileResponse: any | null = null;
private profilesFetchPromise: Promise<any> | null = null;
  shortlistedMeUserIds: string[] = [];
    userProfileImage = '';
    loggedInProfileId = '';
userProfileName = '';
userGender = '';
userCaste = '';
userRasi = '';
userNakshatra = '';
  shortlistedByYouIds: string[] = [];

viewedByYouIds: string[] = [];

contactRevealedIds: string[] = [];

whoViewedMeIds: string[] = [];

showBiodataPopup = true;
showApprovalMessage = false;
filters = {
  caste: null as string | null,
  religion: null as string | null,
  gender: null as string | null,
  maritalStatus: null as string | null,
  location: null as string | null,
  education: null as string | null,
  profession: null as string | null,
  state: null as string | null,
  ageFrom: null as number | null,
  ageTo: null as number | null,
  radius: null as number | null
};
appliedFilters = {
  caste: null as string | null,
  religion: null as string | null,
  gender: null as string | null,
  maritalStatus: null as string | null,
  location: null as string | null,
  education: null as string | null,
  profession: null as string | null,
  state: null as string | null,
  ageFrom: null as number | null,
  ageTo: null as number | null,
  radius: null as number | null
};

  translations = {
    en: {
      header: {
        miniTitle: 'Matrimony Profiles',
        title: 'Find Your Perfect Match',
        subtitle:
          'Explore genuine and verified profiles tailored for meaningful relationships.'
      },
      tabs: {
        browse: 'All Profiles',
        liked: 'Liked Profiles',
        likedMe: 'Who Liked Me'
      },
      plan: {
        expiresIn: 'Expires in',
        day: 'day',
        days: 'days',
        expiredText: 'Your plan has expired',
        viewed: 'Viewed',
        remaining: 'Remaining',
        status: 'Status',
        usageProgress: 'Usage Progress',
        profilesUsed: 'profiles used',
        upgradeNow: 'Upgrade Now',
        seePlans: 'See Plans',
        renewPlan: 'Renew Plan',
        onlyLeft: 'Only',
        profileViewsLeft: 'profile views left',
        unlockText:
          'Upgrade now to unlock more matching profiles and premium features.',
        subscriptionExpired: 'Your subscription has expired',
        renewText:
          'Renew now to continue viewing profiles and sending interests.',
        active: 'Active',
        lowBalance: 'Low Balance',
        limitReached: 'Limit Reached',
        expired: 'Expired'
      },
      filters: {
        caste: 'Caste',
        religion: 'Religion',
        gender: 'Gender',
        maritalStatus: 'Marital Status',
        location: 'City',
        state: 'State',
        education: 'Education',
        ageFrom: 'Age From',
        ageTo: 'Age To',
        radius: 'Radius (km)',
        nearbyOnly: 'Nearby',
        search: 'Apply Filters',
        reset: 'Reset'
      },
      profile: {
        age: 'Age',
        religion: 'Religion',
        location: 'Location',
        profession: 'Profession',
        education: 'Education',
        maritalStatus: 'Marital Status',
        caste: 'Caste',
        gender: 'Gender',
        distance: 'Distance',
        viewProfile: 'View Profile',
        like: 'Like',
        liked: 'Liked',
        removeLike: 'Remove Like',
        likeBack: 'Like Back',
        likedBadge: 'Liked',
        likedMeBadge: 'Liked You'
      },
      empty: {
        likedTitle: 'No liked profiles yet',
        likedText: 'You can like a profile and see it listed here.',
        likedMeTitle: 'No likes received yet',
        likedMeText: 'Profiles that like you will appear here.',
        browseTitle: '',
        browseText: 'Try changing your filters to see more profiles.'
      },
      alerts: {
        planExpired: 'Your plan has expired. Please upgrade.',
        limitReached: 'Profile limit reached. Upgrade your plan.',
        interestSent: 'Interest sent to',
        expiredOnly: 'Your plan has expired.',
        loginRequired: 'Please login or register to view full profile.',
        geoDenied:
          'Location permission denied. Radius filter will use city filter only.',
        geoUnavailable:
          'Unable to get your current location. Radius filter will use city filter only.',
        invalidProfileCode: 'This profile does not have a valid profile code yet.',
        approvalPendingTitle:
'Your profile is under verification',

approvalPendingText:
'Your biodata has been submitted successfully. Admin approval is required before viewing matching profiles.For more details contact 99433 15331'
      },
sidebar: {
  allMatches: 'All Matches',

  yourMatches: 'Your Matches',
  yourMatchesText: 'View all the profiles that match your preferences',

  basedOnActivity: 'Based on activity',

  shortlistedByYou: 'Shortlisted by you',
  shortlistedByYouText: 'Matches you have shortlisted',

  whoShortlistedYou: 'Who shortlisted you',
  whoShortlistedYouText: 'Members who shortlisted your profile',

  viewedByYou: 'Viewed by you',
  viewedByYouText: 'Matches you have viewed',

  recentlyJoined: 'Recently joined & nearby matches',

  newlyJoined: 'Newly Joined',
  newlyJoinedText: 'Matches who joined within the last 30 days',

  nearbyMatches: 'Nearby matches',
  nearbyMatchesText: 'Matches near your location',

  profileDetails: 'Based on profile details',

  withPhotos: 'Matches with photos',
  withPhotosText: 'Matches that have added photos',

  withHoroscope: 'Matches with horoscope',
  withHoroscopeText: 'Matches that have added horoscope',

  similarHobbies: 'Matches with similar hobbies',
  similarHobbiesText: 'Matches who have hobbies similar to you'

  ,

astroCompatibility: 'Based on astrological compatibility',

starMatches: 'Star matches',
starMatchesText: 'Matches with compatible star sign',

horoscopeMatches: 'Horoscope matches',
horoscopeMatchesText: 'Matches with horoscope matching yours',

lookingForSomeone: 'Members who are looking for someone like you',

mutualMatches: 'Mutual matches',
mutualMatchesText:
  'Matches whose profile match your preferences and vice versa',

lookingForYou: 'Looking for you',
lookingForYouText:
  'Matches whose preferences match your profile',

preferenceMatches: 'Matches based on preferences',

cityPreference: 'City/location preference',
cityPreferenceText:
  'Matches based on your preferred city/location',

nriMatches: 'NRI matches',
nriMatchesText:
  'Matches from outside India',

otherMatches: 'Other matches',

assistedMatches: 'Assisted matches',
assistedMatchesText:
  'Matches whose profiles are handled by a relationship manager'
}
    },
    ta: {
      header: {
        miniTitle: 'திருமண சுயவிவரங்கள்',
        title: 'உங்கள் சரியான வாழ்க்கைத் துணையை கண்டுபிடிக்கவும்',
        subtitle:
          'நம்பகமான மற்றும் சரிபார்க்கப்பட்ட சுயவிவரங்களைப் பார்த்து அர்த்தமுள்ள உறவை உருவாக்குங்கள்.'
      },
      tabs: {
        browse: 'அனைத்து சுயவிவரங்கள்',
        liked: 'பிடித்த சுயவிவரங்கள்',
        likedMe: 'என்னை விரும்பியவர்கள்'
      },
      plan: {
        expiresIn: 'காலாவதி ஆக இன்னும்',
        day: 'நாள்',
        days: 'நாட்கள்',
        expiredText: 'உங்கள் திட்டம் காலாவதியாகிவிட்டது',
        viewed: 'பார்த்தவை',
        remaining: 'மீதமுள்ளவை',
        status: 'நிலை',
        usageProgress: 'பயன்பாட்டு முன்னேற்றம்',
        profilesUsed: 'சுயவிவரங்கள் பயன்படுத்தப்பட்டது',
        upgradeNow: 'இப்போதே மேம்படுத்தவும்',
        seePlans: 'திட்டங்களை பார்க்கவும்',
        renewPlan: 'திட்டத்தை புதுப்பிக்கவும்',
        onlyLeft: 'மட்டும்',
        profileViewsLeft: 'சுயவிவர பார்வைகள் மீதமுள்ளது',
        unlockText:
          'மேலும் பொருத்தமான சுயவிவரங்கள் மற்றும் பிரீமியம் அம்சங்களை பெற இப்போதே மேம்படுத்தவும்.',
        subscriptionExpired: 'உங்கள் சந்தா காலாவதியாகிவிட்டது',
        renewText:
          'சுயவிவரங்களை பார்க்கவும் ஆர்வம் அனுப்பவும் திட்டத்தை புதுப்பிக்கவும்.',
        active: 'செயலில் உள்ளது',
        lowBalance: 'குறைந்த இருப்பு',
        limitReached: 'வரம்பு முடிந்தது',
        expired: 'காலாவதியானது'
      },
      filters: {
        caste: 'ஜாதி',
        religion: 'மதம்',
        gender: 'பாலினம்',
        maritalStatus: 'திருமண நிலை',
        location: 'நகரம்',
        state: 'மாநிலம்',
        education: 'கல்வி',
        ageFrom: 'வயது முதல்',
        ageTo: 'வயது வரை',
        radius: 'அருகிலுள்ள தூரம் (கி.மீ)',
        nearbyOnly: 'அருகில்',
        search: 'வடிகட்டு',
        reset: 'மீட்டமை'
      },
      profile: {
        age: 'வயது',
        religion: 'மதம்',
        location: 'இடம்',
        profession: 'தொழில்',
        education: 'கல்வி',
        maritalStatus: 'திருமண நிலை',
        caste: 'ஜாதி',
        gender: 'பாலினம்',
        distance: 'தூரம்',
        viewProfile: 'சுயவிவரம் பார்க்க',
        like: 'பிடிக்கும்',
        liked: 'பிடித்தது',
        removeLike: 'பிடித்ததை நீக்கு',
        likeBack: 'மீண்டும் விருப்பம் தெரிவி',
        sendInterest: 'ஆர்வம் அனுப்பு',
        likedBadge: 'பிடித்தது',
        likedMeBadge: 'உங்களை விரும்பினார்'
      },
      empty: {
        likedTitle: 'இன்னும் பிடித்த சுயவிவரங்கள் இல்லை',
        likedText: 'ஒரு சுயவிவரத்தை விரும்பினால் அது இங்கே தோன்றும்.',
        likedMeTitle: 'இன்னும் யாரும் விருப்பம் தெரிவிக்கவில்லை',
        likedMeText: 'உங்களை விரும்பிய சுயவிவரங்கள் இங்கே தோன்றும்.',
        browseTitle: 'பொருந்தும் சுயவிவரங்கள் இல்லை',
        browseText: 'மேலும் சுயவிவரங்களை பார்க்க வடிகட்டலை மாற்றவும்.'
      },
      alerts: {
        planExpired: 'உங்கள் திட்டம் காலாவதியாகிவிட்டது. தயவுசெய்து மேம்படுத்தவும்.',
        limitReached: 'சுயவிவர பார்வை வரம்பு முடிந்துவிட்டது. திட்டத்தை மேம்படுத்தவும்.',
        interestSent: 'ஆர்வம் அனுப்பப்பட்டது',
        expiredOnly: 'உங்கள் திட்டம் காலாவதியாகிவிட்டது.',
        loginRequired: 'முழு சுயவிவரத்தை பார்க்க தயவுசெய்து உள்நுழையவும் அல்லது பதிவு செய்யவும்.',
        geoDenied:
          'உங்கள் இருப்பிட அனுமதி மறுக்கப்பட்டது. Radius filter நகர அடிப்படையில் மட்டும் செயல்படும்.',
        geoUnavailable:
          'உங்கள் தற்போதைய இருப்பிடத்தை பெற முடியவில்லை. Radius filter நகர அடிப்படையில் மட்டும் செயல்படும்.',
        invalidProfileCode: 'இந்த profile-க்கு சரியான profile code இன்னும் இல்லை.',
        approvalPendingTitle:
'உங்கள் சுயவிவரம் சரிபார்ப்பில் உள்ளது',

approvalPendingText:
'உங்கள் விவரங்கள் வெற்றிகரமாக சமர்ப்பிக்கப்பட்டுள்ளது. நிர்வாகி அனுமதி கிடைத்த பிறகு பொருத்தமான சுயவிவரங்களை பார்க்கலாம்.மேலும் விவரங்களுக்கு தொடர்பு கொள்ளவும்: 99433 15331'
      },
      sidebar: {
  allMatches: 'அனைத்து பொருத்தங்கள்',
  yourMatches: 'உங்கள் பொருத்தங்கள்',
  yourMatchesText: 'உங்கள் விருப்பங்களுக்கு பொருந்தும் அனைத்து சுயவிவரங்களையும் பார்க்கவும்',

  basedOnActivity: 'செயல்பாடுகளின் அடிப்படையில்',
  shortlistedByYou: 'நீங்கள் பிடித்தவர்கள்',
  shortlistedByYouText: 'நீங்கள் பிடித்த சுயவிவரங்கள்',
  whoShortlistedYou: 'உங்களை பிடித்தவர்கள்',
  whoShortlistedYouText: 'உங்கள் சுயவிவரத்தை பிடித்த உறுப்பினர்கள்',
  viewedByYou: 'நீங்கள் பார்த்தவர்கள்',
  viewedByYouText: 'நீங்கள் பார்த்த பொருத்தங்கள்',

  recentlyJoined: 'சமீபத்தில் சேர்ந்தவர்கள் மற்றும் அருகிலுள்ள பொருத்தங்கள்',
  newlyJoined: 'புதிய உறுப்பினர்கள்',
  newlyJoinedText: 'கடந்த 30 நாட்களில் சேர்ந்தவர்கள்',
  nearbyMatches: 'அருகிலுள்ள பொருத்தங்கள்',
  nearbyMatchesText: 'உங்கள் இடத்திற்கு அருகிலுள்ள பொருத்தங்கள்',

  profileDetails: 'சுயவிவர விவரங்களின் அடிப்படையில்',
  withPhotos: 'புகைப்படம் உள்ளவர்கள்',
  withPhotosText: 'புகைப்படம் சேர்த்துள்ள பொருத்தங்கள்',
  withHoroscope: 'ஜாதகம் உள்ளவர்கள்',
  withHoroscopeText: 'ஜாதகம் சேர்த்துள்ள பொருத்தங்கள்',
  similarHobbies: 'ஒத்த பொழுதுபோக்கு உள்ளவர்கள்',
  similarHobbiesText: 'உங்களுடன் ஒத்த பொழுதுபோக்குகள் உள்ளவர்கள்',
  

astroCompatibility: 'ஜோதிட பொருத்தத்தின் அடிப்படையில்',

starMatches: 'நட்சத்திர பொருத்தங்கள்',
starMatchesText:
  'உங்கள் நட்சத்திரத்துடன் பொருந்தும் பொருத்தங்கள்',

horoscopeMatches: 'ஜாதக பொருத்தங்கள்',
horoscopeMatchesText:
  'உங்கள் ஜாதகத்துடன் பொருந்தும் பொருத்தங்கள்',

lookingForSomeone:
  'உங்களைப் போன்றவரை தேடுகிற உறுப்பினர்கள்',

mutualMatches: 'இருவருக்கும் பொருத்தமானவர்கள்',
mutualMatchesText:
  'உங்கள் விருப்பங்களும் அவர்களின் விருப்பங்களும் பொருந்தும் உறுப்பினர்கள்',

lookingForYou: 'உங்களை தேடுபவர்கள்',
lookingForYouText:
  'உங்கள் சுயவிவரத்துடன் பொருந்தும் விருப்பங்கள் கொண்டவர்கள்',

preferenceMatches:
  'விருப்பங்களின் அடிப்படையிலான பொருத்தங்கள்',

cityPreference: 'நகரம் / இட விருப்பம்',
cityPreferenceText:
  'நீங்கள் தேர்ந்தெடுத்த நகரம் / இடத்தின் அடிப்படையிலான பொருத்தங்கள்',

nriMatches: 'வெளிநாட்டு பொருத்தங்கள்',
nriMatchesText:
  'இந்தியாவிற்கு வெளியே உள்ள பொருத்தங்கள்',

otherMatches: 'மற்ற பொருத்தங்கள்',

assistedMatches: 'உதவி செய்யப்பட்ட பொருத்தங்கள்',
assistedMatchesText:
  'உறவு மேலாளரால் நிர்வகிக்கப்படும் சுயவிவரங்கள்'
}
    }
  };

  
async ngOnInit(): Promise<void> {
  const requestedTab =
    this.router.parseUrl(this.router.url)
      .queryParams['tab'];

  this.activeTab =
    requestedTab === 'liked' || requestedTab === 'likedMe'
      ? requestedTab
      : 'browse';


this.sidebarFilter = 'all';
this.resetFilters();


 // Restore previous page and filters after reset
this.restoreReturnState();

if (!this.isBrowser) return;

// Do not restore an old Shortlist filter
// when opening the normal Profiles page.
const queryParams =
  this.router.parseUrl(this.router.url).queryParams;

if (
  !queryParams['category'] &&
  !queryParams['s'] &&
  (
    this.sidebarFilter === 'shortlistedByYou' ||
    this.sidebarFilter === 'shortlistedMe'
  )
) {
  this.sidebarFilter = 'all';
  this.currentPage = 1;

  sessionStorage.removeItem(
    this.getUserStorageKey('astro_profiles_return_state')
  );
}


// ==========================================
// DASHBOARD - SHORTLISTED BY ME
// ==========================================

const dashboardCategory =
  this.router.parseUrl(this.router.url)
    .queryParams['category'];


if (
  dashboardCategory === 'shortlisted-by-you' ||
  dashboardCategory === 'shortlisted-me'
) {
  this.sidebarFilter =
    dashboardCategory === 'shortlisted-by-you'
      ? 'shortlistedByYou'
      : 'shortlistedMe';

  this.currentPage = 1;

  sessionStorage.removeItem(
    this.getUserStorageKey('astro_profiles_scroll')
  );
}

 // ==========================================
 // DASHBOARD - VIEW HISTORY NAVIGATION
 // ==========================================

if (
  dashboardCategory === 'viewed-by-you' ||
  dashboardCategory === 'viewed-by-me' ||
  dashboardCategory === 'who-viewed-me'
) {
  this.sidebarFilter =
    dashboardCategory === 'who-viewed-me'
      ? 'whoViewedMe'
      : 'viewedByYou';

  this.currentPage = 1;

  sessionStorage.removeItem(
    this.getUserStorageKey('astro_profiles_scroll')
  );
}

if (dashboardCategory === 'no-caste') {
  this.resetFilters();
  this.memberSearchFilters.noCastePreferenceOnly = true;
  this.sidebarFilter = 'all';
  this.currentPage = 1;
}

if (dashboardCategory === 'remarriage') {
  this.resetFilters();
  this.sidebarFilter = 'remarriage';
  this.currentPage = 1;
}


  // ==========================================
  // OTHER COMMUNITY PROFILES NAVIGATION
  // ==========================================

  if (dashboardCategory === 'other-community') {

    const selectedCaste = String(
      queryParams['caste'] || ''
    ).trim();

    const selectedGender = String(
      queryParams['gender'] || ''
    ).trim().toLowerCase();

    if (
      selectedCaste &&
      (selectedGender === 'male' ||
       selectedGender === 'female')
    ) {

      // Clear previous search filters.
      this.resetFilters();

      // Open normal profile browsing.
      this.activeTab = 'browse';
      this.sidebarFilter = 'all';

      // Apply selected community and gender.
      this.filters.caste = selectedCaste;
      this.filters.gender = selectedGender;

      this.appliedFilters = {
        ...this.filters
      };

      // Synchronize existing search sidebar.
      this.memberSearchFilters = {
        ...this.memberSearchFilters,
        caste: selectedCaste,
        gender: selectedGender
      };

      this.currentPage = 1;

      // Do not restore an old scroll or search state.
      sessionStorage.removeItem(
        this.getUserStorageKey(
          'astro_profiles_scroll'
        )
      );

      sessionStorage.removeItem(
        this.getUserStorageKey(
          'astro_profiles_return_state'
        )
      );
    }
  }

// ==========================================
// EXISTING CACHE LOGIC - KEEP UNCHANGED
// ==========================================

const cachedView = Profiles.memberViewCache;


const currentUserId =
  String(this.getLoggedInUserId() || '');

const currentToken =
  localStorage.getItem('matrimony_token') || '';

const savedScroll = sessionStorage.getItem(
  this.getUserStorageKey('astro_profiles_scroll')
);

const canRestoreCachedPage =
  this.activeTab === 'browse' &&
  savedScroll !== null &&
  Number.isFinite(Number(savedScroll)) &&
  !!currentUserId &&
  cachedView !== null &&
  cachedView.userId === currentUserId &&
  cachedView.token === currentToken &&
  cachedView.profiles.length > 0;

// No longer hide the whole page.
this.isRestoringCachedView = false;

// Show loading only when cached return data is unavailable.
this.isLoading =
  this.activeTab === 'browse' && !canRestoreCachedPage;

if (canRestoreCachedPage && cachedView) {

  // Restore matching information before rendering cards.
  this.userGender = cachedView.userGender;
  this.userCaste = cachedView.userCaste;
  this.userRasi = cachedView.userRasi;
  this.userNakshatra = cachedView.userNakshatra;
  this.userLat = cachedView.userLat;
  this.userLng = cachedView.userLng;

  // Restore cached profile cards.
  this.profiles = cachedView.profiles;
  this.memberFilterProfiles = cachedView.filterProfiles;
  this.memberFilterOptions = cachedView.filterOptions;

  // Restore the saved scroll position.
  this.pendingCachedScroll = Number(savedScroll);
}

this.cdr.markForCheck();



if (this.activeTab === 'browse') {

  const cache = Profiles.memberViewCache;

  const currentUserId =
    String(this.getLoggedInUserId() || '');

  const currentToken =
    localStorage.getItem('matrimony_token') || '';

  const hasValidCache =
    this.isLoggedIn &&
    cache !== null &&
    cache.userId === currentUserId &&
    cache.token === currentToken &&
    cache.profiles.length > 0;

  // Fetch profiles only when prepared data is unavailable.
  if (!hasValidCache) {
    this.profilesFetchPromise = this.profilesService
      .getProfiles()
      .toPromise()
      .then(
        data => ({ success: true, data }),
        error => ({ success: false, error })
      );
  }
}

  // Start independent data loading concurrently.
  // These requests no longer block the main profiles API.



const optionsPromise = Promise.allSettled([
  this.loadReligionOptions(),
  this.loadFilterTables(),
  this.loadCurrentPlan()
]);


  // Logged-in gender and profile ID are required
  // to exclude the user's own profile and show
  // only opposite-gender matches.
 
if (this.isLoggedIn) {
  await this.loadLoggedInUserProfile();

  // Default to own caste on a fresh normal Profiles visit.
  // Keep Dashboard selections and saved return state intact.
  const currentParams =
    this.router.parseUrl(this.router.url).queryParams;

  const returningToProfiles =
    !!currentParams['s'] ||
    sessionStorage.getItem(
      this.getUserStorageKey('astro_profiles_scroll')
    ) !== null;

  if (
    this.activeTab === 'browse' &&
    this.sidebarFilter === 'all' &&
    !currentParams['category'] &&
    !returningToProfiles &&
    String(this.userCaste || '').trim()
  ) {
    this.resetFilters();
    this.currentPage = 1;
  }
}


  // Load the actual matches without waiting
  // for all dropdown filter tables.
  if (this.activeTab === 'browse') {
    if (!this.isLoggedIn) {
      await this.loadProfilesFromApi();
    } else {
   
const canViewProfiles =
  await this.checkUserApprovalStatus();

if (canViewProfiles) {

  const cache = Profiles.memberViewCache;

  const currentUserId =
    String(this.getLoggedInUserId() || '');

  const currentToken =
    localStorage.getItem('matrimony_token') || '';

  const validCache =
    cache !== null &&
    cache.userId === currentUserId &&
    cache.token === currentToken &&
    cache.profiles.length > 0;

  if (validCache && cache) {

    // Reuse already prepared profile cards
    this.profiles = cache.profiles;

    // Reuse existing search dropdown data
    this.memberFilterProfiles = cache.filterProfiles;
    this.memberFilterOptions = cache.filterOptions;

    // Skip the full profiles API loading process
    this.isLoading = false;

    this.cdr.detectChanges();

    // Restore previous scroll position
    this.restoreProfilesScroll();

  } else {

    // First visit or unavailable cache
    await this.loadProfilesFromApi();

  }

} else {

  this.isLoading = false;
  this.isRestoringCachedView = false;
  this.cdr.detectChanges();

}

    }
  } else {
    this.isLoading = false;
  }

  this.cdr.markForCheck();

  // Complete the remaining noncritical data.
  void optionsPromise.then(() => {
    if (!this.destroyed) {
      this.cdr.markForCheck();
    }
  });


if (this.isLoggedIn) {
  void Promise.allSettled([
    this.loadLikedProfiles(),
    this.loadLikedMeProfiles(),
    this.loadShortlistedByYou(),
    this.loadShortlistedMe(),
    this.loadViewedByMe(),
    this.loadWhoViewedMe()
  ]);
}

}


get currentLang(): 'en' | 'ta' {
  return this.app.currentLang;
}

  get tr() {
    return this.translations[this.currentLang];
  }

asLangText(value: string | null | undefined): LangText {
    const text = value?.trim() || '';
  return {
    en: text,
    ta: text
  };
}

private asLangTextTa(
  enValue: string | null | undefined,
  taValue: string | null | undefined
): LangText {
  const en = enValue?.trim() || '';
  const ta = taValue?.trim() || en;

  return { en, ta };
}

private hasTamilText(value: string | null | undefined): boolean {
  return /[\u0B80-\u0BFF]/.test(String(value || ''));
}

private async translateText(
  text: string | null | undefined,
  target: 'en' | 'ta'
): Promise<string> {

  const value = String(text || '').trim();

  if (!value) return '';


  try {

    const response:any =
      await this.profilesService
      .translateText(value,target)
      .toPromise();


    return response?.translatedText || value;


  }
  catch(error){

    console.error(
      "Translation error",
      error
    );

    return value;

  }

}



/* ==========================================
   PROFILE LANGUAGE VALUES
   FAST LOADING — ENGLISH + TAMIL
========================================== */

private async makeLangText(
  enValue: string | null | undefined,
  taValue: string | null | undefined
): Promise<LangText> {

  const en = String(enValue ?? '').trim();
  const ta = String(taValue ?? '').trim();

  // Use the saved English and Tamil values.
  // Do not delay profile loading with
  // unnecessary translation API requests.

  return {
    en: en || ta,
    ta: ta || en
  };
}


 private normalizeText(
  value: string | null | undefined
): string {
  return String(value || '').toLowerCase().trim();
}

  private normalizeGender(value: string | null | undefined): 'male' | 'female' | '' {
  const gender = String(value || '').toLowerCase().trim();

  if (gender === 'male' || gender === 'ஆண்') return 'male';
  if (gender === 'female' || gender === 'பெண்') return 'female';

  return '';
}


private isOppositeGender(
  profileGenderValue: string | null | undefined
): boolean {

  if (!this.isLoggedIn) {
    return true;
  }

  const myGender = this.normalizeGender(this.userGender);
  const profileGender = this.normalizeGender(profileGenderValue);

  if (!myGender || !profileGender) {
    return false;
  }

  return myGender !== profileGender;
}


  private toNullableNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  }
private hasRealProfileCode(id: string): boolean {
  return /^(AMI|AAM)-/i.test(String(id || '').trim());
}

private getLoggedInUserId(): string | null {
  if (!this.isBrowser) return null;

  try {
    const rawUser =
      localStorage.getItem('matrimony_user') ||
      localStorage.getItem('user') ||
      localStorage.getItem('loggedInUser');

    if (rawUser) {
      const parsed = JSON.parse(rawUser);

      return (
        parsed?.user_id ||
        parsed?._id ||
        parsed?.id ||
        parsed?.userId ||
        null
      );
    }
  } catch (error) {
    console.error('Error reading user from localStorage:', error);
  }

  return localStorage.getItem('app_user_id');
}

  private getUserStorageKey(key: string): string {
    const userId = this.getLoggedInUserId();
    return userId ? `${key}_${userId}` : key;
  }


private getDaysLeft(endDate: string | null | undefined): number {
  if (!endDate) return 0;

  const expiryTime = new Date(endDate).getTime();

  if (!Number.isFinite(expiryTime)) return 0;

  const remainingMs = expiryTime - Date.now();

  if (remainingMs <= 0) return 0;

  return Math.ceil(remainingMs / (1000 * 60 * 60 * 24));
}

private showMembershipExpiryNotification(subscription: any): void {

  if (!this.isBrowser || !subscription?.end_date) return;

  const userId = this.getLoggedInUserId();
  if (!userId) return;

  const expiry = new Date(subscription.end_date);
  const now = new Date();

  if (!Number.isFinite(expiry.getTime())) return;

  const today = Date.UTC(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  const expiryDay = Date.UTC(
    expiry.getFullYear(),
    expiry.getMonth(),
    expiry.getDate()
  );

  const days = expiry.getTime() <= now.getTime()
    ? -1
    : Math.round((expiryDay - today) / 86400000);

  if (days > 2) return;

  if (days >= 0 && this.currentPlan.expired) return;

  const key = `astro_expiry_${userId}_${subscription.subscription_id || subscription.plan_id}_${expiry.getTime()}_${days}`;

  if (this.lastExpiryNotificationKey === key) return;

  try {
    if (localStorage.getItem(key)) return;
  } catch {}

  const ta = this.currentLang === 'ta';

  if (days === -1) {

    this.snackbar.error(
      ta
        ? 'உங்கள் மெம்பர்ஷிப் காலம் முடிந்துவிட்டது. தொடர்ந்து மெம்பர்ஷிப் வசதிகளை பயன்படுத்த உங்கள் பிளானை புதுப்பிக்கவும்.'
        : 'Your membership has expired. Please renew your plan to continue using membership benefits.',
      ta
        ? 'மெம்பர்ஷிப் காலம் முடிந்துவிட்டது'
        : 'Membership expired'
    );

  } else if (days === 0) {

    this.snackbar.warning(
      ta
        ? 'உங்கள் மெம்பர்ஷிப் இன்றுடன் முடிவடைகிறது. உங்கள் மெம்பர்ஷிப் பிளானை புதுப்பிக்கவும்.'
        : 'Your membership expires today. Please renew your membership plan.',
      ta
        ? 'மெம்பர்ஷிப் இன்று முடிவடைகிறது'
        : 'Membership expires today'
    );

  } else if (days === 1) {

    this.snackbar.warning(
      ta
        ? 'உங்கள் மெம்பர்ஷிப் நாளையுடன் முடிவடைகிறது. உங்கள் மெம்பர்ஷிப் பிளானை புதுப்பிக்க மறக்காதீர்கள்.'
        : 'Your membership expires tomorrow. Please remember to renew your plan.',
      ta
        ? 'மெம்பர்ஷிப் நாளை முடிவடைகிறது'
        : 'Membership expires tomorrow'
    );

  } else if (days === 2) {

    this.snackbar.info(
      ta
        ? 'உங்கள் மெம்பர்ஷிப் முடிய இன்னும் 2 நாட்கள் உள்ளன. தொடர்ந்து மெம்பர்ஷிப் வசதிகளை பயன்படுத்த உங்கள் பிளானை புதுப்பிக்கவும்.'
        : 'Your membership expires in 2 days. Please renew your plan to continue enjoying membership benefits.',
      ta
        ? 'மெம்பர்ஷிப் புதுப்பித்தல் நினைவூட்டல்'
        : 'Membership renewal reminder'
    );

  }

  this.lastExpiryNotificationKey = key;

  try {
    localStorage.setItem(key, 'shown');
  } catch {}
}

get isLoggedIn(): boolean {
  return !!this.getLoggedInUserId();
}

  tryGetUserLocation(): void {
  if (!this.isBrowser || !('geolocation' in navigator)) {
  return;
}

  navigator.geolocation.getCurrentPosition(
  (position) => {
    this.userLat = position.coords.latitude;
    this.userLng = position.coords.longitude;
    this.geoLocationReady = true;
    this.geoLocationDenied = false;

    // ✅ ADD THIS PART ONLY
  
this.profiles = this.profiles.map(profile => ({
  ...profile,
  distanceKm: this.getDistanceForProfile(profile)
}));

this.cdr.detectChanges();

  },
      (error) => {
        console.warn('Geolocation error:', error);
     // do nothing
        this.cdr.detectChanges();
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000
      }
    );
  }

  calculateDistanceKm(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
    const toRad = (value: number) => (value * Math.PI) / 180;
    const earthRadiusKm = 6371;

    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return earthRadiusKm * c;
  }

  getDistanceForProfile(profile: ProfileItem): number | null {
    if (
      this.userLat === null ||
      this.userLng === null ||
      profile.latitude === null ||
      profile.longitude === null
    ) {
      return null;
    }

    return this.calculateDistanceKm(
      this.userLat,
      this.userLng,
      profile.latitude,
      profile.longitude
    );
  }

  private getCityCenterByName(cityName: string | null | undefined): { lat: number; lng: number } | null {
    const normalizedCity = this.normalizeText(cityName);
    if (!normalizedCity) return null;

    const matchingProfiles = this.profiles.filter((profile) => {
      const profileCity = this.normalizeText(this.getText(profile.city));
      return (
        profileCity === normalizedCity &&
        profile.latitude !== null &&
        profile.longitude !== null
      );
    });

    if (matchingProfiles.length === 0) return null;

    const total = matchingProfiles.reduce(
      (acc, profile) => {
        acc.lat += profile.latitude ?? 0;
        acc.lng += profile.longitude ?? 0;
        return acc;
      },
      { lat: 0, lng: 0 }
    );

    return {
      lat: total.lat / matchingProfiles.length,
      lng: total.lng / matchingProfiles.length
    };
  }

  private getDistanceFromSelectedCity(profile: ProfileItem): number | null {
    const selectedCityCenter = this.getCityCenterByName(this.appliedFilters.location);

    if (
      !selectedCityCenter ||
      profile.latitude === null ||
      profile.longitude === null
    ) {
      return null;
    }

    return this.calculateDistanceKm(
      selectedCityCenter.lat,
      selectedCityCenter.lng,
      profile.latitude,
      profile.longitude
    );
  }

  formatDistance(distance: number | null | undefined): string {
    if (distance === null || distance === undefined || !Number.isFinite(distance)) {
      return '-';
    }
    return `${distance.toFixed(1)} km`;
  }

async loadCurrentPlan(): Promise<void> {
  const userId = this.getLoggedInUserId();

  if (!userId) {
    this.currentPlan = {
      name: 'No Active Plan',
      profileViewLimit: 0,
      profileViewsUsed: 0,
      contactLimit: 0,
      contactsUsed: 0,
      daysLeft: 0,
      expired: true
    };
    return;
  }

  try {
   const response: any = await this.profilesService
  .getCurrentPlan(userId)
  .toPromise();
const activeSubscription = response?.data || null;

if (!activeSubscription) {
  this.currentPlan = {
    name: 'No Active Plan',
    profileViewLimit: 0,
    profileViewsUsed: 0,
    contactLimit: 0,
    contactsUsed: 0,
    daysLeft: 0,
    expired: true
  };

  if (response?.success === true) {
    try {
      const saved = localStorage.getItem(
        `astro_last_membership_${userId}`
      );

      if (saved) {
        const previous = JSON.parse(saved);

        if (
          previous?.end_date &&
          new Date(previous.end_date).getTime() <= Date.now()
        ) {
          this.showMembershipExpiryNotification(previous);
        }
      }
    } catch {}
  }

  this.cdr.detectChanges();
  return;
}

    const daysLeft = this.getDaysLeft(activeSubscription.end_date);

    this.currentSubscriptionId = activeSubscription.subscription_id || '';
    this.currentPlanId = activeSubscription.plan_id || '';

    this.currentPlan = {
      name: activeSubscription.plan_name || activeSubscription.plan_id || 'Active Plan',
      profileViewLimit: Number(activeSubscription.profile_view_limit || 0),
      profileViewsUsed: Number(activeSubscription.profile_views_used || 0),
      contactLimit: Number(activeSubscription.total_contacts_allowed || 0),
      contactsUsed: Number(activeSubscription.contacts_used || 0),
      daysLeft,
      expired:
  activeSubscription.is_active !== true ||
  (activeSubscription.subscription_status_id != null &&
 activeSubscription.subscription_status_id !== 'ACTIVE') ||
  !Number.isFinite(new Date(activeSubscription.end_date).getTime()) ||
  new Date(activeSubscription.end_date).getTime() <= Date.now()
    };
if (response?.success === true && !this.currentPlan.expired) {
  try {
    localStorage.setItem(
      `astro_last_membership_${userId}`,
      JSON.stringify({
        subscription_id: activeSubscription.subscription_id,
        plan_id: activeSubscription.plan_id,
        end_date: activeSubscription.end_date
      })
    );
  } catch {}
}


      this.showMembershipExpiryNotification(activeSubscription);

    this.cdr.detectChanges();
  } catch (error) {
    console.error('Load current plan error:', error);
  }
}

/* ==========================================
   AUTO REFRESH MEMBERSHIP PLAN
========================================== */

@HostListener('window:focus')
onMembershipPageFocus(): void {

  if (!this.isBrowser || !this.isLoggedIn || this.destroyed) {
    return;
  }

  void this.loadCurrentPlan();
}

  async loadProfilesFromApi(): Promise<void> {
    this.isLoading = true;
    this.cdr.detectChanges();

    try {

console.time('PROFILE_API_TIME');


const result = this.profilesFetchPromise
  ? await this.profilesFetchPromise
  : await this.profilesService
      .getProfiles()
      .toPromise()
      .then(
        data => ({ success: true, data }),
        error => ({ success: false, error })
      );

this.profilesFetchPromise = null;

if (!result.success) {
  throw result.error;
}

const response: any = result.data;


console.timeEnd('PROFILE_API_TIME');

if (this.destroyed) return;
const rows = Array.isArray(response)
  ? response
  : Array.isArray(response?.data)
    ? response.data
    : [];

    const filteredRows = rows
  .filter((row: any) => {

    const loggedInUserId = String(this.getLoggedInUserId() || '').trim();
    const rowUserId = String(row.user_id || '').trim();

    const loggedInName = String(this.userProfileName || '').toLowerCase().trim();
    const rowName = String(row.full_name || '').toLowerCase().trim();

// Apply these only AFTER LOGIN
if (this.isLoggedIn) {

  // Don't show own profile

const rowProfileId = String(
  row.profile_id || row._id || ''
).trim();

const isOwnUser =
  !!loggedInUserId &&
  rowUserId === loggedInUserId;

const isOwnProfile =
  !!this.loggedInProfileId &&
  rowProfileId === this.loggedInProfileId;

if (isOwnUser || isOwnProfile) {
  return false;
}


  // Show only opposite gender
  if (!this.isOppositeGender(row.gender_text)) {
    return false;
  }

}
    // =========================

    if (!row) return false;

    const status = String(row.profile_status || '').toLowerCase().trim();
    if (status === 'draft') return false;

    const usableId = row.profile_id || '';
    return !!usableId;
  });

console.log('REAL PROFILE CHECK', {
  totalFromApi: rows.length,
  femaleFromApi: rows.filter(
    (r: any) =>
      this.normalizeGender(r.gender_text) === 'female'
  ).length,
  maleFromApi: rows.filter(
    (r: any) =>
      this.normalizeGender(r.gender_text) === 'male'
  ).length,
  afterFiltering: filteredRows.length,
  loggedInGender: this.userGender
});

/* PROFILE LOADING DIAGNOSTIC */

console.log('MATCH DIAGNOSTIC', {
  apiTotal: rows.length,
  afterInitialFilters: filteredRows.length,
  loggedInGender: this.normalizeGender(this.userGender),
  apiGenderValues: [
    ...new Set(
      rows.map((row: any) =>
        String(row.gender_text || '').trim()
      )
    )
  ],
  missingProfileIds: rows.filter(
    (row: any) => !row.profile_id
  ).length
});

// Build Member Search filter options from existing API data.
// No additional API request.

this.memberFilterProfiles = filteredRows
  .map(
    (row: unknown): PublicProfile | null =>
      toPublicProfile(row, '')
  )
  .filter(
    (profile: PublicProfile | null): profile is PublicProfile =>
      profile !== null
  );

this.memberFilterOptions = makeOptions(
  this.memberFilterProfiles
);

console.log('SUBCASTE DEBUG', {
  apiValues: filteredRows.slice(0, 5).map((row: any) => ({
    caste: row.caste_text,
    sub_caste_text: row.sub_caste_text,
    subCaste: row.subCaste
  })),
  mappedProfiles: this.memberFilterProfiles.length,
  dropdownOptions: this.memberFilterOptions.subCaste
});

this.profiles = await Promise.all(
  filteredRows.map(async (row: any) => {
  const usableId = row.profile_code || row.user_id || row.profile_id || '';



return {
  id: String(row.profile_code || '').trim(),
  profileId: String(row.profile_id || '').trim(),
  userId: String(row.user_id || '').trim(),
  dob: row.dob || null,
      name: await this.makeLangText(row.full_name, row.full_name_ta),
      age: Number(row.age || 0),
religion: await this.makeLangText(
  row.religion_text || '-',
  this.getTamilProfileValue('religion', row.religion_text)
),

maritalStatus: await this.makeLangText(
  row.marital_status_text || '-',
  this.getTamilProfileValue('maritalStatus', row.marital_status_text)
),

caste: await this.makeLangText(
  row.caste_text || '-',
  this.casteMap[String(row.caste_text || '').trim().toLowerCase()] || row.caste_text
),

gender: await this.makeLangText(
  row.gender_text || '-',
  this.getTamilProfileValue('gender', row.gender_text)
),
nakshatra: await this.makeLangText(
  row.nakshatra_text,
  row.nakshatra_text_ta || row.nakshatra_text
),
rasi: await this.makeLangText(
  row.rasi_text || '',
  row.rasi_text_ta || row.rasi_text || ''
),
location: await this.makeLangText(
  row.city_text || row.location_text,
  this.getTamilFromOptions(this.cityOptions, row.city_text || row.location_text)
),

city: await this.makeLangText(
  row.city_text,
  this.getTamilFromOptions(this.cityOptions, row.city_text)
),

state: await this.makeLangText(
  row.state_text,
  this.getTamilFromOptions(this.stateOptions, row.state_text)
),

country: String(row.country_text || '').trim(),


noCastePreference: (() => {
  const value =
    row.no_caste_preference ??
    row.noCastePreference ??
    row.religion?.noCastePreference ??
    row.religion?.no_caste_preference;

  if (value === true || value === 1 ||
      value === '1' || value === 'true') {
    return true;
  }

  if (value === false || value === 0 ||
      value === '0' || value === 'false') {
    return false;
  }

  return null;
})(),

childrenStatus: (() => {
  const value =
    row.personal?.childrenStatus ??
    row.children_status ??
    row.childrenStatus;

  if (value === true || value === 1 ||
      ['yes', 'true', '1'].includes(String(value).toLowerCase())) {
    return true;
  }

  if (value === false || value === 0 ||
      ['no', 'false', '0'].includes(String(value).toLowerCase())) {
    return false;
  }


  return null;
})(),

secondMarriageReason: String(
  row.second_marriage_reason || ''
).trim(),

education: await this.makeLangText(

  row.education_text || '-',
  row.education_text_ta || this.getTamilProfileValue('education', row.education_text)
),

profession: await this.makeLangText(
  row.occupation_text || '-',
  row.occupation_text_ta || this.getTamilProfileValue('profession', row.occupation_text)
),

image: row.profile_image_url || 'assets/default-avatar.png',
      liked: false,
      latitude: this.toNullableNumber(row.latitude),
      longitude: this.toNullableNumber(row.longitude),
      distanceKm: null
    } as ProfileItem;
  })
);

  this.likedMeProfiles = [];

// ==========================================
// CACHE PREPARED AFTER-LOGIN PROFILES
// ==========================================

if (this.isBrowser && this.isLoggedIn) {
  Profiles.memberViewCache = {
    userId: String(this.getLoggedInUserId() || ''),
    token: localStorage.getItem('matrimony_token') || '',
    profiles: this.profiles,
    filterProfiles: this.memberFilterProfiles,
    filterOptions: this.memberFilterOptions,

    userGender: this.userGender,
    userCaste: this.userCaste,
    userRasi: this.userRasi,
    userNakshatra: this.userNakshatra,
    userLat: this.userLat,
    userLng: this.userLng
  };
}

this.cdr.detectChanges();
} catch (error) {
  console.error('Load profiles error:', error);
  this.profiles = [];
  this.cdr.detectChanges();

} finally {
  this.isLoading = false;

  // Keep restored page within the available results
  const maxPage = Math.max(1, this.totalPages);

  this.currentPage = Math.min(
    Math.max(1, this.currentPage),
    maxPage
  );

  this.cdr.detectChanges();

  // Restore previous position after the cards render
  if (!this.destroyed && this.profiles.length > 0) {
    this.restoreProfilesScroll();
  }
}
}
// ==========================================
// RESTORE AFTER-LOGIN PROFILE SCROLL
// ==========================================

// ==========================================
// RESTORE EXACT SCROLL POSITION AFTER BIODATA
// ==========================================

private restoreProfilesScroll(): void {
  if (!this.isBrowser) return;

  const scrollKey = this.getUserStorageKey(
    'astro_profiles_scroll'
  );

  const savedPosition = sessionStorage.getItem(scrollKey);

  // No position saved — make the page visible.
  if (savedPosition === null) {
    this.isRestoringCachedView = false;
    this.cdr.detectChanges();
    return;
  }

  const position = Number(savedPosition);

  // Invalid position — clear and reveal the page.
  if (!Number.isFinite(position) || position < 0) {
    sessionStorage.removeItem(scrollKey);
    this.isRestoringCachedView = false;
    this.cdr.detectChanges();
    return;
  }

 // Restore after the profile cards are rendered.
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    if (this.destroyed) return;

    window.scrollTo({
      top: position,
      behavior: 'instant'
    });

    sessionStorage.removeItem(scrollKey);

    this.isRestoringCachedView = false;
    this.cdr.detectChanges();
  });
});
}

private getTamilProfileValue(
  type: string,
  value: string | null | undefined
): string {

  const text = String(value || '').trim();

  const map: any = {

    gender: {
      Male: 'ஆண்',
      Female: 'பெண்'
    },

  maritalStatus: {
  'First Marriage': 'முதல் திருமணம்',
  'Second Marriage': 'மறுமணம்',
  Unmarried: 'திருமணம் ஆகாதவர்',
  Divorced: 'மறுமணம்',
  Widowed: 'துணையை இழந்தவர்'
},
    religion: {
      Hindu: 'இந்து',
      Christian: 'கிறிஸ்துவர்',
      Muslim: 'முஸ்லிம்'
    },

   education: {
  BCom: 'பி.காம்',
  BTech: 'பி.டெக்',
  BE: 'பி.இ',
  MBA: 'எம்.பி.ஏ'
},

profession: {
  developer: 'டெவலப்பர்',
  look: 'லுக்',
  'software engineer': 'மென்பொருள் பொறியாளர்',
  teacher: 'ஆசிரியர்',
  doctor: 'மருத்துவர்'
},



  };

  return map[type]?.[text] || text;
}

private getTamilFromOptions(
  options: LangText[],
  value: string | null | undefined
): string {
  const text = String(value || '').toLowerCase().trim();

  const found = options.find(item =>
    String(item.en || '').toLowerCase().trim() === text ||
    String(item.ta || '').toLowerCase().trim() === text
  );

  return found?.ta || String(value || '').trim();
}

async loadShortlistedMe(){

const userId=this.getLoggedInUserId();

if(!userId) return;


try{

const res:any =
await this.profilesService
.getShortlistedByUser(userId)
.toPromise();


this.shortlistedMeUserIds =
(res.received || [])
.map((x:any)=>
String(x.profile_code)
);


this.cdr.detectChanges();


}
catch(error){

console.error(
"Shortlist received error",
error
);

}

}

// ==========================================
// VIEWED BY ME — USER SIDE ONLY
// ==========================================

async loadViewedByMe(): Promise<void> {
  const userId = this.getLoggedInUserId();

  if (!userId) return;

  try {
    const res: any = await this.profilesService
      .getViewedByMe(userId)
      .toPromise();


this.viewedByYouIds = (res?.data || [])
  .map((item: any) =>
    String(item.profile_code || '').trim()
  )
  .filter(Boolean);

this.contactRevealedIds = (res?.data || [])
  .filter((item: any) => item.contactUnlocked === true)
  .map((item: any) =>
    String(item.profile_code || '').trim()
  )
  .filter(Boolean);

this.cdr.detectChanges();


  } catch (error) {
    console.error('Viewed by me error:', error);
  }
}

 // ==========================================
 // WHO VIEWED ME — USER SIDE ONLY
 // ==========================================

async loadWhoViewedMe(): Promise<void> {
  const profileId = this.loggedInProfileId;

  if (!profileId) return;

  try {
    const res: any = await this.profilesService
      .getWhoViewedMe(profileId)
      .toPromise();

    this.whoViewedMeIds = (res?.data || [])
      .map((item: any) =>
        String(item.profile_code || '').trim()
      )
      .filter(Boolean);

    this.cdr.detectChanges();

  } catch (error) {
    console.error('Who viewed me error:', error);
  }
}

async loadShortlistedByYou(){

const userId = this.getLoggedInUserId();

if(!userId) return;


try{

const res:any =
await this.profilesService
.getShortlistedByUser(userId)
.toPromise();


this.shortlistedByYouIds =
(res.sent || [])
.map((x:any)=>
String(x.profile_code)
);


this.cdr.detectChanges();


}
catch(error){

console.error(
"Shortlist load error",
error
);

}


}
async loadLikedProfiles(): Promise<void> {

  const userId = this.getLoggedInUserId();

  if (!userId) {
    this.likedProfilesCount = 0;
    this.likedProfileIdSet.clear();
    return;
  }

  try {

    const data: any = await this.profilesService
      .getLikedByMe(userId)
      .toPromise();

    const likedIds = (data || [])
      .map((x: any) => String(x.toUser?._id || x.toUser))
      .filter(Boolean);

    this.likedProfileIdSet = new Set(likedIds);

    this.profiles = this.profiles.map(profile => ({
      ...profile,
      liked: this.likedProfileIdSet.has(profile.userId)
    }));

    this.likedProfilesCount = this.profiles.filter(x => x.liked).length;

    this.cdr.detectChanges();

  } catch (err) {
    console.error(err);
  }

}
async loadLikedMeProfiles(): Promise<void> {

  const userId = this.getLoggedInUserId();

  if (!userId) {
    this.likedMeProfiles = [];
    return;
  }

  try {

    const data: any = await this.profilesService
      .getWhoLikedMe(userId)
      .toPromise();

    const ids = (data || [])
      .map((x: any) => String(x.fromUser?._id || x.fromUser))
      .filter(Boolean);

    this.likedMeProfiles = this.profiles.filter(profile =>
      ids.includes(profile.userId)
    );

    this.cdr.detectChanges();

  } catch (err) {
    console.error(err);
  }

}
startProfileBatchLoading(): void {
  if (!this.isBrowser) return;

  if (this.visibleProfileTimer) {
    clearTimeout(this.visibleProfileTimer);
    this.visibleProfileTimer = null;
  }

  this.visibleProfileCount = 9;
  this.cdr.detectChanges();
}
loadMoreProfilesAfterScroll(): void {
  if (!this.isBrowser) return;
  if (this.visibleProfileTimer) return;
  if (this.visibleProfileCount >= this.filteredProfiles.length) return;

  this.showProfileLoading = true;
  this.cdr.detectChanges();

  this.visibleProfileTimer = setTimeout(() => {
    this.visibleProfileCount += 9;
    this.showProfileLoading = false;
    this.visibleProfileTimer = null;

    this.cdr.detectChanges();
    this.cdr.markForCheck();
  }, 100);
}


async goToAllProfiles(): Promise<void> {

  if (this.isBrowser) {
    sessionStorage.removeItem(
      this.getUserStorageKey('astro_profiles_return_state')
    );

    sessionStorage.removeItem(
      this.getUserStorageKey('astro_profiles_scroll')
    );
  }

  await this.router.navigate(['/profiles']);

  this.activeTab = 'browse';
  this.sidebarFilter = 'all';
  this.currentPage = 1;

  // Existing reset restores the normal
  // member's default caste.
  this.resetFilters();

  this.cdr.detectChanges();
}

  applySidebarFilter(type: string): void {

const protectedFilters = [
  'liked',
  'shortlistedMe',
  'viewedByYou',
  'whoViewedMe',
  'mutual',
  'lookingForYou'
];

if (!this.isLoggedIn && protectedFilters.includes(type)) {
  this.snackbar.error('Please login or register');
  this.router.navigate(['/login']);
  return;
}
    this.sidebarFilter = type;

    if (type === 'all') {
      this.resetFilters();
      this.sidebarFilter = 'all';
      return;
    }

    if (type === 'nearby') {
      this.appliedFilters.radius = this.appliedFilters.radius || 50;
    }

    this.cdr.detectChanges();
  }

 
  get planExpired(): boolean {
    return this.currentPlan.expired;
  }
get hasNoPlan(): boolean {
  return (
    this.currentPlan.name === 'No Active Plan' ||
    this.profileLimit <= 0
  );
}
  get daysLeft(): number {
    return this.currentPlan.daysLeft;
  }

get profileLimit(): number {
  return this.currentPlan.profileViewLimit;
}

get viewedProfiles(): number {
  return this.currentPlan.profileViewsUsed;
}

get remainingProfiles(): number {
  return Math.max(this.profileLimit - this.viewedProfiles, 0);
}

get contactLimit(): number {
  return this.currentPlan.contactLimit;
}

get contactsUsed(): number {
  return this.currentPlan.contactsUsed;
}

get remainingContacts(): number {
  return Math.max(this.contactLimit - this.contactsUsed, 0);
}
  get usagePercent(): number {
    if (this.profileLimit <= 0) return 0;
    return Math.min((this.viewedProfiles / this.profileLimit) * 100, 100);
  }

  get isLowBalance(): boolean {
    return this.remainingProfiles > 0 && this.remainingProfiles <= 5;
  }

get planStatus(): string {

  const tr = this.tr.plan;

  if (this.hasNoPlan) {
    return 'No Plan';
  }

  if (this.planExpired) {
    return tr.expired;
  }

  if (this.remainingProfiles <= 0 && this.profileLimit > 0) {
    return tr.limitReached;
  }

  if (this.isLowBalance) {
    return tr.lowBalance;
  }

  return tr.active;
}
  getPlanClass(): string {
    const name = (this.currentPlan?.name || '').toLowerCase().trim();

    if (name === 'astro alliance') return 'plan-basic';
    if (name === 'tm classic') return 'plan-classic';
    if (name === 'tm premium') return 'plan-premium';
    if (name === 'tm elite') return 'plan-elite';

    return 'plan-default';
  }

  // ==========================================
  // MEMBER PROFILE -> FREE SEARCH CARD MODEL
  // Display adapter only. Does not change
  // matching, subscriptions, likes or API data.
  // ==========================================

  toPublicCardProfile(profile: ProfileItem): PublicProfile {
    const image = String(profile.image || '').trim();

    return {
      code: profile.id,
      name: profile.name.en,
      nameTa: profile.name.ta || profile.name.en,
      age: profile.age > 0 ? profile.age : null,
      gender: profile.gender.en,
      city: profile.city.en,
      district: '',
   state: profile.state.en,

country: profile.country,
religion: profile.religion.en,
caste: profile.caste.en,
noCastePreference: profile.noCastePreference,
subCaste: '',
motherTongue: '',

      maritalStatus: profile.maritalStatus.en,
      education: profile.education.en,
      profession: profile.profession.en,
      heightCm: null,
      annualIncome: '',
      rasi: '',
      nakshatra: profile.nakshatra.en,
      dosham: '',
      diet: '',
      smoking: '',
      drinking: '',
      familyType: '',
      familyValues: '',
      hobbies: [],

      // Let PublicCard display its gender avatar
      // when the member has no real photo.
      image:
        image === 'assets/default-avatar.png'
          ? ''
          : image,

      updatedAt: '',
      latitude: profile.latitude,
      longitude: profile.longitude
    };
  }


  get likedProfiles(): ProfileItem[] {
    return this.profiles.filter(profile => profile.liked);
  }

  private isRasiNakshatraMatch(profile: ProfileItem): boolean {
  const myRasi = this.normalizeText(this.userRasi);
  const myStar = this.normalizeText(this.userNakshatra);

  const profileStar = this.normalizeText(this.getText(profile.nakshatra));

  if (!myRasi || !myStar || !profileStar) return false;

  if (myRasi.includes('rishab') && myStar.includes('rohini')) {
    return [
      'mirugasirisham',
      'thiruvathirai',
      'punarpoosam',
      'poosam',
      'ayilyam',
      'magham',
      'uthiram',
      'hastham',
      'chithirai',
      'swathi',
      'anusham',
      'uthiradam',
      'thiruvonam',
      'avittam',
      'sathayam',
      'uthiratadhi',
      'revathi'
    ].some(star => profileStar.includes(star));
  }

  return false;
}

  get filteredProfiles(): ProfileItem[] {
    const radius = this.appliedFilters.radius;
const userLat = this.userLat;

if (this.sidebarFilter === 'whoViewedMe') {
  return this.profiles.filter(profile =>
    this.whoViewedMeIds.includes(profile.id)
  );
}

const userLng = this.userLng;

if (this.sidebarFilter === 'shortlistedMe') {
  
  return this.profiles.filter(profile =>
    this.shortlistedMeUserIds.includes(profile.id)
  );
}

if (this.sidebarFilter === 'shortlistedByYou') {
  return this.profiles.filter(profile =>
    this.shortlistedByYouIds.includes(profile.id)
  );
}
if (this.sidebarFilter === 'liked') {
  return this.profiles.filter(profile => profile.liked === true);
}
    const result = this.profiles.filter((profile) => {
const religion = this.normalizeText(profile.religion.en);
const city = this.normalizeText(profile.city.en);
const state = this.normalizeText(profile.state.en);
const education = this.normalizeText(profile.education.en);
const profession = this.normalizeText(profile.profession.en);
const maritalStatus = this.normalizeText(profile.maritalStatus.en);
const caste = this.normalizeText(profile.caste.en);
const gender = this.normalizeText(profile.gender.en);
      const matchesOppositeGender =
  !this.isLoggedIn || this.isOppositeGender(this.getText(profile.gender));
      const casteFilter = this.normalizeText(this.appliedFilters.caste);
      const religionFilter = this.normalizeText(this.appliedFilters.religion);
      const genderFilter = this.normalizeText(this.appliedFilters.gender);
      const maritalStatusFilter = this.normalizeText(this.appliedFilters.maritalStatus);
      const locationFilter = this.normalizeText(this.appliedFilters.location);
      const stateFilter = this.normalizeText(this.appliedFilters.state);
      const educationFilter = this.normalizeText(this.appliedFilters.education);
      const professionFilter = this.normalizeText(this.appliedFilters.profession);
      const radiusFilter = this.appliedFilters.radius;

      const matchesCaste = !casteFilter || caste === casteFilter;

const matchesNoCastePreference =
  !this.memberSearchFilters.noCastePreferenceOnly ||
  profile.noCastePreference === true;

      const matchesReligion = !religionFilter || religion === religionFilter;
      const matchesGender = !genderFilter || gender === genderFilter;
      const matchesMaritalStatus = !maritalStatusFilter || maritalStatus === maritalStatusFilter;
      const matchesEducation = !educationFilter || education === educationFilter;
      const matchesProfession = !professionFilter || profession === professionFilter;
      const matchesRasi =
  !this.memberSearchFilters.rasi ||
  this.normalizeText(profile.rasi.en) ===
    this.normalizeText(this.memberSearchFilters.rasi);
      const matchesState = !stateFilter || state === stateFilter;
      const matchesAgeFrom =
        this.appliedFilters.ageFrom === null || profile.age >= this.appliedFilters.ageFrom;
      const matchesAgeTo =
        this.appliedFilters.ageTo === null || profile.age <= this.appliedFilters.ageTo;

     
let matchesLocation = true;

if (locationFilter) {
  matchesLocation = city === locationFilter;
}

if (matchesLocation && radiusFilter !== null && radiusFilter > 0) {

  if (
    this.userLat == null ||
    this.userLng == null ||
    profile.latitude == null ||
    profile.longitude == null
  ) {
    matchesLocation = false;
  } else {

    const distance = this.calculateDistanceKm(
      this.userLat,
      this.userLng,
      profile.latitude,
      profile.longitude
    );

    profile.distanceKm = distance;

    matchesLocation = distance <= radiusFilter;
  }
}

  


return (
  matchesOppositeGender &&
  matchesCaste &&
  matchesNoCastePreference &&
  matchesReligion &&
  matchesGender &&
  matchesMaritalStatus &&
  matchesLocation &&
  matchesState &&

  (
    !this.memberSearchFilters.country ||
    this.normalizeText(profile.country) ===
      this.normalizeText(this.memberSearchFilters.country)
  ) &&

  (
    !this.memberSearchFilters.photoOnly ||
    (
      !!profile.image &&
      profile.image !== 'assets/default-avatar.png'
    )
  ) &&

matchesEducation &&
matchesProfession &&
matchesRasi &&
matchesAgeFrom &&
matchesAgeTo
);

    });

    const sidebarFiltered = result.filter((profile) => {
      if (this.sidebarFilter === 'all') return true;


if (this.sidebarFilter === 'remarriage') {
  const status = this.normalizeText(profile.maritalStatus.en);

  const isRemarriage = [
    'second marriage',
    'divorced',
    'widowed'
  ].includes(status);


const reason = this.normalizeText(profile.secondMarriageReason);

const matchesReason =
  this.remarriageReasonFilter === 'all' ||
  (this.remarriageReasonFilter === 'divorced' &&
    reason.startsWith('divorc')) ||
  (this.remarriageReasonFilter === 'widowed' &&
    reason.startsWith('widow'));


  const matchesChildren =
    this.remarriageChildrenFilter === 'all' ||
    (this.remarriageChildrenFilter === 'yes'
      ? profile.childrenStatus === true
      : profile.childrenStatus === false);

  return isRemarriage && matchesReason && matchesChildren;
}



 if (this.sidebarFilter === 'liked') {
  return profile.liked === true;
}

    if (this.sidebarFilter === 'shortlistedMe') {
 return this.shortlistedMeUserIds.includes(profile.id);
}

     
if (
  this.sidebarFilter === 'viewedByYou' ||
  this.sidebarFilter === 'viewed'
) {
  return this.viewedByYouIds.includes(profile.id);
}


      if (this.sidebarFilter === 'newlyJoined') {
        
        return true;
      }

      if (this.sidebarFilter === 'nearby') {
        const distance = this.getDistanceForProfile(profile);
        return distance !== null && distance <= 50;
      }

      if (this.sidebarFilter === 'photos') {
        return !!profile.image && profile.image !== 'assets/default-avatar.png';
      }

      if (this.sidebarFilter === 'education') {
        return !!this.getText(profile.education);
      }

      if (this.sidebarFilter === 'profession') {
        return !!this.getText(profile.profession);
      }

      if (this.sidebarFilter === 'location') {
        return !!this.getText(profile.location);
      }

      if (this.sidebarFilter === 'nri') {
        return !this.normalizeText(this.getText(profile.location)).includes('india');
      }

      if (this.sidebarFilter === 'mutual') {
        return profile.liked === true;
      }

      if (this.sidebarFilter === 'lookingForYou') {
        return true;
      }
    if (this.sidebarFilter === 'star') {
      
  return this.isRasiNakshatraMatch(profile);

  
}

      return true;
    });

    return sidebarFiltered
      .map((profile) => {
        let distanceKm: number | null = null;

        if (this.appliedFilters.radius !== null && this.appliedFilters.radius > 0) {
          if (this.appliedFilters.location) {
            distanceKm = this.getDistanceFromSelectedCity(profile);
          } else {
            distanceKm = this.getDistanceForProfile(profile);
          }
        }

        return {
          ...profile,
          distanceKm
        };
      })
.sort((a, b) => {

  // Free Search -> don't sort by caste
  if (!this.isLoggedIn) {
    return 0;
  }



const myCaste = this.normalizeText(this.userCaste);

const aSameCaste =
  !!myCaste &&
  (
    this.normalizeText(a.caste.en) === myCaste ||
    this.normalizeText(a.caste.ta) === myCaste
  );

const bSameCaste =
  !!myCaste &&
  (
    this.normalizeText(b.caste.en) === myCaste ||
    this.normalizeText(b.caste.ta) === myCaste
  );

  if (aSameCaste && !bSameCaste) return -1;
  if (!aSameCaste && bSameCaste) return 1;

  const radiusActive = this.appliedFilters.radius !== null;
  if (!radiusActive) return 0;

  const aDistance = a.distanceKm ?? Number.MAX_SAFE_INTEGER;
  const bDistance = b.distanceKm ?? Number.MAX_SAFE_INTEGER;

  return aDistance - bDistance;
});
  }
async loadEducationOptions(){

  try {

    const response:any =
      await this.profilesService
      .getEducationOptions()
      .toPromise();


    this.educationOptions =
      (response.data || [])
      .map((item:any)=>({

        en:
          item.en ||
          item.education_name ||
          item.name ||
          item,


        ta:
          item.ta ||
          item.education_name_ta ||
          item.name_ta ||
          item.en ||
          item

      }));


  }
  catch(error){

    console.error(
      "Education loading error",
      error
    );

  }

}
async loadFilterTables(): Promise<void> {
try {

  const response:any =
    await this.profilesService
    .getMaritalStatusOptions()
    .toPromise();


  const maritalData =
    response.data || [];


  this.maritalStatusOptions =
    maritalData
    .map((x:any)=>({

      en:
        String(
          x.nameEn || ""
        ).trim(),


      ta:
        String(
          x.nameTa || x.nameEn || ""
        ).trim()

    }))
    .filter(
      (x:LangText)=>x.en
    );


}
catch(error){

 console.error(
  "Marital status loading error",
  error
 );

}
try {

  const response:any =
    await this.profilesService
    .getStateOptions()
    .toPromise();


  const stateData =
    response.data || [];


  this.stateOptions =
    stateData
    .map((x:any)=>({

      en:
        String(
          x.nameEn || ""
        ).trim(),


      ta:
        String(
          x.nameTa || x.nameEn || ""
        ).trim()


    }))
    .filter(
      (x:LangText)=>x.en
    );


}
catch(error){

 console.error(
   "State loading error",
   error
 );

}
try {

  const response:any =
    await this.profilesService
    .getCityOptions()
    .toPromise();


  const cityData =
    response.data || [];


  this.cityOptions =
    cityData
    .map((x:any)=>({

      en:
        String(
          x.nameEn || ""
        ).trim(),


      ta:
        String(
          x.nameTa || x.nameEn || ""
        ).trim(),


      state:
        String(
          x.stateId?.nameEn || ""
        )
        .toLowerCase()
        .trim()

    }))
    .filter(
      (x:any)=>x.en
    );


}
catch(error){

 console.error(
  "City loading error",
  error
 );

}


try {

  const response:any =
    await this.profilesService
    .getCasteOptions()
    .toPromise();


  const casteData =
    response.data || [];


  this.casteOptions =
    casteData
    .map((x:any)=>({

      en:
        String(
          x.nameEn || ""
        ).trim(),


      ta:
        String(
          x.nameTa || x.nameEn || ""
        ).trim(),


      religion:
        String(
          x.religionId?.nameEn || ""
        )
        .toLowerCase()
        .trim()

    }))
    .filter(
      (x:any)=>x.en
    );


  this.casteMap = {};


  this.casteOptions.forEach((x:any)=>{

    this.casteMap[
      x.en.toLowerCase()
    ] =
      x.ta || x.en;

  });


}
catch(error){

 console.error(
  "Caste loading error",
  error
 );

}

try {

  const response:any =
    await this.profilesService
    .getGenderMasterOptions()
    .toPromise();


  const genderData =
    response.data || response || [];


  this.genderOptions =
    genderData
    .map((x:any)=>{

      const en =
        String(
          x.gender_name ||
          x.name ||
          x
        ).trim();


      return {

        en,

        ta:this.getTamilProfileValue(
          'gender',
          en
        )

      };

    })
    .filter(
      (x:LangText)=>x.en
    );


}
catch(error){

 console.error(
   "Gender loading error",
   error
 );

}
try {

  const response:any =
    await this.profilesService
    .getProfessionOptions()
    .toPromise();


  const professionData =
    response.data || response || [];


  this.professionOptions =
    professionData.map((item:string)=>({

      en:item,

      ta:this.getTamilProfileValue(
        'profession',
        item
      )

    }));


}
catch(error){

 console.error(
   "Profession loading error",
   error
 );

}
  this.cdr.detectChanges();
}

  getText(value: string | LangText): string {
    if (typeof value === 'string') return value;
    return value?.[this.currentLang] || value?.en || '';
  }
getDistrictOnly(location: string): string {

  if (!location) return '-';

  const parts = location
    .split(',')
    .map(x => x.trim())
    .filter(Boolean);

  return parts[0] || '-';
}



  trackByProfile(index: number, profile: ProfileItem): string {
    return profile.id || String(index);
  }
private scrollFilterToStart(): void {
  setTimeout(() => {
    const el = this.filterBarRef?.nativeElement as any;

    if (el) {
      el.scrollLeft = 0;
    }
  }, 150);
}


  setTab(tab: TabType): void {
    this.activeTab = tab;
    
    this.cdr.detectChanges();
  }

onMemberFiltersChange(next: SearchFilters): void {
  this.memberSearchFilters = { ...next };

  // Connect shared filters to existing matching logic.
  this.appliedFilters = {
    ...this.appliedFilters,
    gender: next.gender || null,
    religion: next.religion || null,
    caste: next.caste || null,
    maritalStatus: next.maritalStatus || null,
    location: next.city || null,
    state: next.state || null,
    education: next.education || null,
    profession: next.profession || null,

ageFrom: next.ageFrom,
ageTo: next.ageTo
};

// Keep the existing filter bar synchronized.
this.filters = { ...this.appliedFilters };

// Return to page 1 when filters change.
this.currentPage = 1;

  this.cdr.markForCheck();
}

applyFilters(forceClose?: boolean): void {

  this.appliedFilters = { ...this.filters };

  // Synchronize the shared Find Your Match filters.
  this.memberSearchFilters = {
    ...this.memberSearchFilters,
    gender: this.appliedFilters.gender ?? '',
    religion: this.appliedFilters.religion ?? '',
    caste: this.appliedFilters.caste ?? '',
    maritalStatus: this.appliedFilters.maritalStatus ?? '',
    city: this.appliedFilters.location ?? '',
    state: this.appliedFilters.state ?? '',
    education: this.appliedFilters.education ?? '',
    profession: this.appliedFilters.profession ?? '',
    ageFrom: this.appliedFilters.ageFrom,
    ageTo: this.appliedFilters.ageTo
  };

// Return to page 1 after applying filters.
this.currentPage = 1;
  this.cdr.detectChanges();

  this.scrollFilterToStart();
}


  resetFilters(): void {
    this.filters = {
      caste: null,
      religion: null,
      gender: null,
      maritalStatus: null,
      location: null,
      education: null,
      profession: null,
      state: null,
      ageFrom: null,
      ageTo: null,
      radius: null
    };

    this.appliedFilters = { ...this.filters };

this.memberSearchFilters = {
  ...EMPTY_FILTERS,
  
};

this.searchTerms = {
  ageFrom: '',
  ageTo: '',
  religion: '',
  caste: '',
  gender: '',
  maritalStatus: '',
  location: '',
  education: '',
   profession: '',
  state: '',
  radius: ''
};
   
// Reset to the default caste for this page.
const params =
  this.router.parseUrl(this.router.url).queryParams;

const category = String(params['category'] || '');

const defaultCaste =
  this.isLoggedIn && this.activeTab === 'browse'
    ? category === 'other-community'
      ? String(params['caste'] || '').trim()
      : !category
        ? String(this.userCaste || '').trim()
        : ''
    : '';

if (defaultCaste) {
  this.filters.caste = defaultCaste;
  this.appliedFilters.caste = defaultCaste;
  this.memberSearchFilters.caste = defaultCaste;
}

this.mobileFilterOpen = false;
this.cdr.detectChanges();

this.scrollFilterToStart();
  }

  /**
   * Basic profile previews are free for everyone. Do NOT check subscription
   * or request the premium /profile/view endpoint when View Profile is clicked.
   * The public endpoint serves only approved + published, public fields.
   */
  viewProfile(profile: ProfileItem): void {
    const code = String(profile?.id || '').trim();
    if (!code) {
      this.snackbar.error(this.tr.alerts.invalidProfileCode);
      return;
    }
    void this.router.navigate(['/free-profile', code]);
  }
instantLike(event: MouseEvent, profile: ProfileItem): void {
  event.preventDefault();
  event.stopPropagation();

  console.log('❤️ HEART BUTTON CLICKED');
  console.log(profile);

  this.likeProfile(profile);
}
async likeProfile(profile: ProfileItem): Promise<void> {

  const userId = this.getLoggedInUserId();

  if (!userId) {
    this.snackbar.error('Please login');
    return;
  }

  try {

    const res: any = await this.profilesService
      .toggleLike(userId, profile.userId)
      .toPromise();

      console.log('WHO SHORTLISTED ME:', res);
console.log('RECEIVED PROFILE CODES:', this.shortlistedMeUserIds);

    profile.liked = res.liked;

    await this.loadLikedProfiles();
    await this.loadLikedMeProfiles();

    this.cdr.detectChanges();

  } catch (err) {
    console.error(err);
  }

}
async sendInterest(profile: ProfileItem): Promise<void> {

  const userId = this.getLoggedInUserId();

  if (!userId) {
    this.snackbar.error('Please login first');
    this.router.navigate(['/login']);
    return;
  }

  try {

    const response:any =
      await this.profilesService
      .sendInterest(
        userId,
        profile.userId
      )
      .toPromise();


    if(response?.success){

      this.snackbar.success(
        'Interest sent successfully'
      );

    }
    else{

      this.snackbar.error(
        response?.message || 
        'Failed to send interest'
      );

    }


  }
  catch(error:any){

    console.error(
      "Interest error",
      error
    );


    if(error?.status === 409){

      this.snackbar.error(
        'Already sent interest'
      );

      return;
    }


    this.snackbar.error(
      'Failed to send interest'
    );

  }

}

  upgradePlan(): void {
    this.router.navigate(['/plans']);
  }
async loadLoggedInUserProfile(): Promise<void> {
  const userId = this.getLoggedInUserId();

  if (!userId) return;

  try {
    const response: any = await this.profilesService.getMyProfile().toPromise();
    this.startupProfileResponse = response;
    const data = response?.data;

    if (!data) return;
this.loggedInProfileId = String(
  data._id ||
  data.profile_id ||
  data.profileId ||
  ''
).trim();
    this.userProfileName =
      data.basic?.fullName?.[this.currentLang] ||
      data.basic?.fullName?.en ||
      '';

this.userProfileImage =
  data.media?.profileImage ||
  data.media?.profileImageUrl ||
  '';

this.userGender =
  data.basic?.gender ||
  data.gender_text ||
  data.gender ||
  data.personal?.gender ||
  '';
  if (!this.userGender && this.isBrowser) {
  const rawUser =
    localStorage.getItem('matrimony_user') ||
    localStorage.getItem('user') ||
    localStorage.getItem('loggedInUser');

  if (rawUser) {
    const parsed = JSON.parse(rawUser);
    this.userGender =
      parsed.gender ||
      parsed.gender_text ||
      parsed.userGender ||
      '';
  }
}
console.log('LOGGED USER ID:', userId);
console.log('LOGGED USER GENDER:', this.userGender);      

this.userCaste =
  data.religion?.caste ||
  data.religion?.otherCaste ||
  data.caste_text ||
  '';
  console.log('LOGGED USER CASTE:', this.userCaste);

    this.userRasi =
      data.astrology?.rasiText ||
      '';

    this.userNakshatra =
      data.astrology?.nakshatraText ||
      '';

    this.userLat = this.toNullableNumber(data.address?.latitude);
    this.userLng = this.toNullableNumber(data.address?.longitude);

    this.cdr.detectChanges();
  } catch (error) {
    console.error('Load logged in user profile error:', error);
  }
}
  renewPlan(): void {
    this.router.navigate(['/plans']);
  }
async refreshUserProfileLanguage(): Promise<void> {

  const userId = this.getLoggedInUserId();

  if (!userId) return;


  try {

const response: any =
  this.startupProfileResponse ??
  await this.profilesService
    .getMyProfile()
    .toPromise();

this.startupProfileResponse = null;


    const data =
      response?.data;


    if(!data) return;


    const fullName =
      data.basic?.fullName;


    this.userProfileName =
      this.currentLang === 'ta'
      ? (
          fullName?.ta ||
          fullName?.en ||
          ''
        )
      : (
          fullName?.en ||
          fullName?.ta ||
          ''
        );


    this.cdr.detectChanges();


  }
  catch(error){

    console.error(
      "Refresh profile language error",
      error
    );

  }

}
// ==========================================
// RESTORE CACHED PROFILES SCROLL EARLY
// ==========================================

ngAfterViewInit(): void {
  if (!this.isBrowser) return;

  const position = this.pendingCachedScroll;

  if (position === null) return;

  window.scrollTo({
    top: position,
    behavior: 'instant'
  });

  this.pendingCachedScroll = null;
}
ngOnDestroy(): void {
  this.destroyed = true;

  if (this.visibleProfileTimer) {
    clearTimeout(this.visibleProfileTimer);
    this.visibleProfileTimer = null;
  }
}
private async checkUserApprovalStatus(): Promise<boolean> {

  const userId = this.getLoggedInUserId();

  if (!userId) {
    return true;
  }

  try {


const response: any =
  this.startupProfileResponse ??
  await this.profilesService
    .getMyProfile()
    .toPromise();



    const profile =
      response?.data?.profile ||
      response?.profile ||
      response?.data;


    const status =
      String(profile?.profileStatus || '')
      .toLowerCase()
      .trim();


    console.log(
      "CURRENT PROFILE STATUS:",
      status
    );

if(status === 'pending' || status === 'draft'){

  this.showApprovalMessage = true;

  this.profiles = [];

  this.isLoading = false;

  this.cdr.detectChanges();

  return false;
}

    if(status === 'approved'){

      this.showApprovalMessage = false;

      return true;
    }


    return false;


  } catch(error){

    console.error(
      "Approval check error",
      error
    );

    return false;
  }

}
async loadAgeOptions(){

  try {

    const response:any =
      await this.profilesService
      .getAgeOptions()
      .toPromise();


    if(response?.success){

      this.ageFromOptions = response.data;

      this.ageToOptions = response.data;

    }


  } catch(error){

    console.error(
      "Age options loading error",
      error
    );

  }

}
async loadGenderOptions(){

  try {

    const response:any =
      await this.profilesService
      .getGenderOptions()
      .toPromise();


    if(response?.success){

      this.genderOptions = response.data;

    }


  } catch(error){

    console.error(
      "Gender options error",
      error
    );

  }

}
async loadReligionOptions(){

  try {

    const response:any =
      await this.profilesService
      .getReligionOptions()
      .toPromise();


    if(response?.success){

      this.religionOptions =
        (response.data || []).map((item:string)=>({

          en:item,

          ta:this.getTamilProfileValue(
            'religion',
            item
          )

        }));

    }


  } catch(error){

    console.error(
      "Religion options error",
      error
    );

  }

}

}