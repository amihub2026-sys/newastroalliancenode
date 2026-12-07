import {
  AfterViewInit,
  Component,
  ElementRef,
  inject,
  NgZone,
  ChangeDetectorRef,
  OnDestroy,
  OnInit,
  PLATFORM_ID
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../services/auth.service';
import { environment } from '../../environments/environment';
import { SUCCESS_STORY_PHOTOS, SuccessStoryPhoto } from './success-stories.data';
import { HomeDiscovery } from './home-discovery/home-discovery';
import { AdvertisementSlider } from './advertisement-slider/advertisement-slider';
import { TestimonialSlider } from './testimonial-slider/testimonial-slider';
import { finalize, timeout } from 'rxjs';
import { DailyMatchesPopup } from '../shared/daily-matches-popup/daily-matches-popup';

interface MatrimonyCommunity {
  nameEn: string;
  nameTa: string;
  count: number;
}


type ActiveForm = 'none' | 'register' | 'login' | 'match';
type Language = 'en' | 'ta';

@Component({
  selector: 'app-home',
  standalone: true,
 
imports: [
  CommonModule,
  RouterLink,
  HomeDiscovery,
  AdvertisementSlider,
  TestimonialSlider,
  DailyMatchesPopup
],

  templateUrl: './home.html',
  styleUrls: [
  './home.scss',
  
  './home.responsive.scss'
]
})
export class Home implements OnInit, AfterViewInit, OnDestroy {

  
  // ==========================================
  // COMMUNITY COUNTS
  // ==========================================
  communitySearch = '';

  communityCounts: Record<string, number> = {};
  communityGenderCounts: Record<string, {
  boys: number;
  girls: number;
}> = {};

  communityCountsLoading = false;
memberGender: 'male' | 'female' | '' = '';

dailyMatchesEligible = false;
memberDailyCaste = '';

dailyMatchProfiles: {
  profileCode: string;
  name: string;
  age: number;
  city: string;
  profession: string;
  image: string;
}[] = [];

showDailyMatchesPopup = false;

// Identify the logged-in member
getDailyMatchStorageKey(): string | null {
  if (!this.isBrowser || !this.auth.isLoggedIn()) {
    return null;
  }

  let userId = '';

  try {
    const raw =
      localStorage.getItem('matrimony_user') ||
      localStorage.getItem('user') ||
      localStorage.getItem('loggedInUser');

    if (raw) {
      const user = JSON.parse(raw);

      userId = String(
        user?.user_id ||
        user?._id ||
        user?.id ||
        user?.userId ||
        ''
      ).trim();
    }
  } catch {
    return null;
  }

  if (!userId) {
    userId = String(
      localStorage.getItem('app_user_id') || ''
    ).trim();
  }

  return userId
    ? `astro_daily_matches_${userId}`
    : null;
}

// Use the member's local calendar date
getDailyMatchDate(): string {
  const today = new Date();

  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0')
  ].join('-');
}

// Check whether today's popup may open
canShowDailyMatchesPopup(): boolean {
  const key = this.getDailyMatchStorageKey();

  if (
    !key ||
    !this.dailyMatchesEligible ||
    this.dailyMatchProfiles.length === 0
  ) {
    return false;
  }

  return localStorage.getItem(key) !==
    this.getDailyMatchDate();
}

// Close and remember dismissal for today
closeDailyMatchesPopup(): void {
  const key = this.getDailyMatchStorageKey();

  if (key) {
    localStorage.setItem(
      key,
      this.getDailyMatchDate()
    );
  }

  this.showDailyMatchesPopup = false;
}

loadDailyMatchMemberCaste(): void {
  const token = localStorage.getItem('matrimony_token');

  if (!this.dailyMatchesEligible || !token) {
    return;
  }

  this.http.get<any>(
    `${environment.apiUrl}/profile/me`,
    {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  ).subscribe({
    next: (response) => {
      if (
        localStorage.getItem('matrimony_token') !== token ||
        !this.dailyMatchesEligible
      ) {
        return;
      }

      const profile = response?.data;

      if (!response?.success || !profile) {
        return;
      }

      const caste = String(
        profile.religion?.casteId?.nameEn ||
        profile.religion?.caste ||
        profile.religion?.otherCaste ||
        profile.religion?.casteText ||
        profile.religion?.casteName ||
        ''
      );

      this.memberDailyCaste = caste
        .normalize('NFKC')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();

if (this.memberDailyCaste) {
  this.dailyMatchProfiles = [];
  this.loadDailyMatchProfiles();
}

    },

    error: (error) => {
      console.error('Member caste loading error:', error);
    }
  });
}


// LOAD REAL PROFILES FOR DAILY MATCH POPUP
loadDailyMatchProfiles(page = 1): void {

  if (
    !this.dailyMatchesEligible ||
    !this.auth.isLoggedIn() ||
    !this.memberGender ||
    page > 10 ||
    this.dailyMatchProfiles.length >= 5
  ) {
    return;
  }

  const token = localStorage.getItem('matrimony_token');

  const requiredGender =
    this.memberGender === 'male' ? 'female' : 'male';

  this.http.get<any>(
    `${environment.apiUrl}/profile`,
    { params: { page: String(page) } }
  ).subscribe({

    next: (response) => {

      if (
        !this.dailyMatchesEligible ||
        !this.auth.isLoggedIn() ||
        localStorage.getItem('matrimony_token') !== token
      ) {
        return;
      }

      const rows = Array.isArray(response?.data)
        ? response.data
        : [];

      for (const row of rows) {

        const gender = String(
          row.gender_text || ''
        ).trim().toLowerCase();

        const code = String(
          row.profile_code || ''
        ).trim();

const caste = String(
  row.caste_text || ''
)
  .normalize('NFKC')
  .trim()
  .replace(/\s+/g, ' ')
  .toLowerCase();

       
if (
  gender !== requiredGender ||
  caste !== this.memberDailyCaste ||
  !code ||
  row.profile_status !== 'approved' ||
  row.is_published !== true ||
  this.dailyMatchProfiles.some(
    p => p.profileCode === code
  )
) {
  continue;
}


        this.dailyMatchProfiles.push({
          profileCode: code,
          name: String(row.full_name || ''),
          age: Number(row.age || 0),
          city: String(row.city_text || ''),
          profession: String(row.occupation_text || ''),
          image: String(
            row.profile_image_url ||
            'assets/default-avatar.png'
          )
        });

        if (this.dailyMatchProfiles.length >= 5) {
          break;
        }
      }

      this.cdr.markForCheck();

      const totalPages = Number(
        response?.pagination?.totalPages || 0
      );

     
if (
  this.dailyMatchProfiles.length < 5 &&
  page < totalPages &&
  page < 10
) {
  this.loadDailyMatchProfiles(page + 1);
} else {
  // All available matches loaded, or reached 5 matches.
  // Open only for an eligible member who has not
  // dismissed today's popup.
  if (this.canShowDailyMatchesPopup()) {
    this.showDailyMatchesPopup = true;
    this.cdr.detectChanges();
  }
}

    },

    error: (error) => {
      console.error('Daily matches API error:', error);
    }
  });
}


  private platformId = inject(PLATFORM_ID);
  private isBrowser = isPlatformBrowser(this.platformId);
  private router = inject(Router);
  private auth = inject(AuthService);
  searchRoute: '/free-search' | '/profiles' = '/free-search';
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);

  activeForm: ActiveForm = 'none';
  readonly storyPhotos = SUCCESS_STORY_PHOTOS;
  trackStory(_: number, item: SuccessStoryPhoto) { return item.id; }
  currentLang: Language = 'en';

  readonly translations: Record<Language, any> = {
    en: {
      hero: [
        {
          title1: 'Find Your Perfect',
          title2: 'Life Partner',
          register: 'Register',
          login: 'Login',
          match: 'Find Your Match'
        },
        {
          title1: 'Trusted Profiles',
          title2: 'Meaningful Matches',
          register: 'Register',
          login: 'Login',
          match: 'Find Your Match'
        },
        {
          title1: 'Start Your Beautiful',
          title2: 'Journey Today',
          register: 'Register',
          login: 'Login',
          match: 'Find Your Match'
        },
        {
          title1: 'Begin Your New',
          title2: 'Happy Chapter',
          register: 'Register',
          login: 'Login',
          match: 'Find Your Match'
        },
{
  title1: 'Together Forever',
  title2: 'Starts Here',
  register: 'Register',
  login: 'Login',
  match: 'Find Your Match'
},
{
  title1: 'Meet Your Dream',
  title2: 'Soulmate Today',
  register: 'Register',
  login: 'Login',
  match: 'Find Your Match'
}
      ],
      popup: {
        registerTitle: 'Create Account',
        loginTitle: 'Login',
        matchTitle: 'Find Your Match',
        name: 'Name',
        namePlaceholder: 'Enter your name',
        email: 'Email',
        emailPlaceholder: 'Enter your email',
        password: 'Password',
        passwordPlaceholderRegister: 'Create password',
        passwordPlaceholderLogin: 'Enter your password',
        searchingFor: 'Searching For',
        lookingFor: 'I am looking for',
        ageFrom: 'Age From',
        ageTo: 'Age To',
        religion: 'Religion',
        registerBtn: 'Register',
        loginBtn: 'Login',
        searchBtn: 'Search Now',
        select: 'Select',
        self: 'Self',
        son: 'Son',
        daughter: 'Daughter',
        brother: 'Brother',
        sister: 'Sister',
        bride: 'Bride',
        groom: 'Groom',
        selectReligion: 'Select Religion',
        christian: 'Christian',
        hindu: 'Hindu',
        muslim: 'Muslim'
      },
      
features: {
  mini: 'WHY CHOOSE US',
  title: 'Find your life partner with confidence',
  items: [
    {
      icon: '👥',
      title: '1 Lakh+ Profiles',
      text: 'Explore a wide network of matrimonial profiles.'
    },
    {
      icon: '🏆',
      title: '10+ Successful Years',
      text: 'A decade of experience helping people begin their matrimonial journey.'
    },
    {
      icon: '🤝',
      title: 'Trusted Service',
      text: 'Personal guidance and friendly support throughout your matchmaking journey.'
    }
  ]
},

      welcome: {
        mini: 'Welcome to ASTRO ALLIANCE',
        title: 'Your trusted matrimony partner',
        text: 'We help families and individuals find meaningful, lasting relationships. Our platform is designed with trust, simplicity, and a smooth user experience.',
        stats: [
          { value: '✓', label: 'Approved profiles' },
          { value: '♡', label: 'Thoughtful matching' },
          { value: '☆', label: 'Member privacy' }
        ]
      },
      moments: {
        mini: 'Moments',
        title: 'How It Works',
        steps: [
          {
            no: '1',
            title: 'Create Profile',
            text: 'Register and complete your details with preferences, family values, and partner expectations.'
          },
          {
            no: '2',
            title: 'Discover Matches',
            text: 'Browse suitable profiles using filters like age, religion, profession, and location.'
          },
          {
            no: '3',
            title: 'Send Interest',
            text: 'Show genuine interest and begin meaningful conversations with the right match.'
          },
          {
            no: '4',
            title: 'Start New Chapter',
            text: 'Build trust, involve families, and move forward toward a happy married life.'
          }
        ]
      },
      cta: {
        title: 'Start your matrimony journey today',
        text: 'Join now and meet genuine profiles for a meaningful future.',
        button: 'Create Free Account'
      }
    },
    ta: {
      hero: [
        {
          title1: 'உங்கள் சிறந்த',
          title2: 'வாழ்க்கைத்துணையை கண்டறியுங்கள்',
          register: 'பதிவு செய்யவும்',
          login: 'உள்நுழையவும்',
          match: 'உங்கள் இணையை காண்க'
        },
        {
          title1: 'நம்பகமான சுயவிவரங்கள்',
          title2: 'அர்த்தமுள்ள இணைகள்',
          register: 'பதிவு செய்யவும்',
          login: 'உள்நுழையவும்',
          match: 'உங்கள் இணையை காண்க'
        },
        {
          title1: 'உங்கள் அழகான',
          title2: 'பயணத்தை இன்று தொடங்குங்கள்',
          register: 'பதிவு செய்யவும்',
          login: 'உள்நுழையவும்',
          match: 'உங்கள் இணையை காண்க'
        },
        {
          title1: 'உங்கள் புதிய',
          title2: 'மகிழ்ச்சியான அத்தியாயத்தை தொடங்குங்கள்',
          register: 'பதிவு செய்யவும்',
          login: 'உள்நுழையவும்',
          match: 'உங்கள் இணையை காண்க'
        },
{
  title1: 'என்றும் இணையும்',
  title2: 'அழகான உறவு',
  register: 'பதிவு செய்யவும்',
  login: 'உள்நுழையவும்',
  match: 'உங்கள் இணையை காண்க'
},
{
  title1: 'உங்கள் கனவு',
  title2: 'இணையை இன்று சந்திக்கவும்',
  register: 'பதிவு செய்யவும்',
  login: 'உள்நுழையவும்',
  match: 'உங்கள் இணையை காண்க'
}
      ],
      popup: {
        registerTitle: 'கணக்கு உருவாக்கு',
        loginTitle: 'உள்நுழைவு',
        matchTitle: 'உங்கள் இணையை தேடுங்கள்',
        name: 'பெயர்',
        namePlaceholder: 'உங்கள் பெயரை உள்ளிடவும்',
        email: 'மின்னஞ்சல்',
        emailPlaceholder: 'உங்கள் மின்னஞ்சலை உள்ளிடவும்',
        password: 'கடவுச்சொல்',
        passwordPlaceholderRegister: 'கடவுச்சொல் உருவாக்கவும்',
        passwordPlaceholderLogin: 'உங்கள் கடவுச்சொல்லை உள்ளிடவும்',
        searchingFor: 'யாருக்காக தேடுகிறீர்கள்',
        lookingFor: 'நான் தேடுவது',
        ageFrom: 'வயது முதல்',
        ageTo: 'வயது வரை',
        religion: 'மதம்',
        registerBtn: 'பதிவு செய்யவும்',
        loginBtn: 'உள்நுழையவும்',
        searchBtn: 'இப்போது தேடுங்கள்',
        select: 'தேர்வு செய்யவும்',
        self: 'எனக்காக',
        son: 'மகனுக்காக',
        daughter: 'மகளுக்காக',
        brother: 'அண்ணன் / தம்பிக்காக',
        sister: 'அக்கா / தங்கைக்காக',
        bride: 'மணமகள்',
        groom: 'மணமகன்',
        selectReligion: 'மதத்தைத் தேர்வு செய்யவும்',
        christian: 'கிறிஸ்துவர்',
        hindu: 'இந்துவர்',
        muslim: 'முஸ்லிம்'
      },
      
features: {
  mini: 'ஏன் எங்களைத் தேர்ந்தெடுக்க வேண்டும்?',
  title: 'நம்பிக்கையுடன் உங்கள் வாழ்க்கைத் துணையைத் தேர்ந்தெடுங்கள்',
  items: [
    {
      icon: '👥',
      title: '1 லட்சத்திற்கும் மேற்பட்ட சுயவிவரங்கள்',
      text: 'பரந்த திருமண வரன் சுயவிவரங்களை ஆராயுங்கள்.'
    },
    {
      icon: '🏆',
      title: '10+ ஆண்டுகள் சிறப்பான சேவை',
      text: 'திருமண சேவையில் பத்து ஆண்டுகளுக்கும் மேலான அனுபவம்.'
    },
    {
      icon: '🤝',
      title: 'நம்பகமான சேவை',
      text: 'உங்கள் திருமணப் பயணத்தின் ஒவ்வொரு நிலையிலும் அன்பான வழிகாட்டுதலும் நட்பான ஆதரவும்.'
    }
  ]
},
      welcome: {
        mini: 'ASTRO ALLIANCE-க்கு வரவேற்கிறோம்',
        title: 'உங்கள் நம்பகமான திருமண துணை',
        text: 'குடும்பங்களும் தனிநபர்களும் அர்த்தமுள்ள, நீண்டநாள் உறவுகளை கண்டுபிடிக்க நாங்கள் உதவுகிறோம். நம்பிக்கை, எளிமை, மற்றும் மென்மையான பயனர் அனுபவத்துடன் எங்கள் தளம் வடிவமைக்கப்பட்டுள்ளது.',
        stats: [
          { value: '✓', label: 'அங்கீகரிக்கப்பட்ட சுயவிவரங்கள்' },
          { value: '♡', label: 'பொருத்தமான இணைகள்' },
          { value: '☆', label: 'உறுப்பினர் தனியுரிமை' }
        ]
      },
      moments: {
        mini: 'பயண கட்டங்கள்',
        title: 'எப்படி இது செயல்படுகிறது',
        steps: [
          {
            no: '1',
            title: 'சுயவிவரம் உருவாக்கு',
            text: 'உங்கள் விருப்பங்கள், குடும்ப மதிப்புகள் மற்றும் எதிர்பார்ப்புகளுடன் பதிவு செய்து விவரங்களை பூர்த்தி செய்யுங்கள்.'
          },
          {
            no: '2',
            title: 'இணைகளை கண்டறி',
            text: 'வயது, மதம், தொழில் மற்றும் இருப்பிடம் போன்ற வடிகட்டல்களைக் கொண்டு பொருத்தமான சுயவிவரங்களை பார்வையிடுங்கள்.'
          },
          {
            no: '3',
            title: 'விருப்பம் தெரிவிக்கவும்',
            text: 'உண்மையான விருப்பத்தை வெளிப்படுத்தி, சரியான இணையுடன் அர்த்தமுள்ள உரையாடலை தொடங்குங்கள்.'
          },
          {
            no: '4',
            title: 'புதிய அத்தியாயம் தொடங்கு',
            text: 'நம்பிக்கையை உருவாக்கி, குடும்பங்களை இணைத்து, மகிழ்ச்சியான திருமண வாழ்க்கைக்குப் பயணம் செய்யுங்கள்.'
          }
        ]
      },
      cta: {
        title: 'உங்கள் திருமண பயணத்தை இன்று தொடங்குங்கள்',
        text: 'இப்போது இணையுங்கள் மற்றும் அர்த்தமுள்ள எதிர்காலத்திற்கான உண்மையான சுயவிவரங்களை சந்திக்கவும்.',
        button: 'இலவச கணக்கு உருவாக்கு'
      }
    }
  };

  get t() {
    return this.translations[this.currentLang];
  }

  currentSlide = 0;
  readonly totalSlides = 6;
  private heroIntervalId: ReturnType<typeof setInterval> | null = null;
  private readonly heroSlideDelay = 5000;

  welcomeCurrentSlide = 0;
  readonly welcomeSlidesCount = 4;
  private welcomeIntervalId: ReturnType<typeof setInterval> | null = null;
  private readonly welcomeSlideDelay = 3200;

  private revealObserver: IntersectionObserver | null = null;

  constructor(
    private readonly zone: NgZone,
    private readonly elementRef: ElementRef<HTMLElement>
  ) {}


  /** Expected backend endpoint: GET /public/community-counts
   * Returns { counts: { "Nadar": 12, "Chettiar": 8 } }.
   * Must aggregate ALL approved + published profiles server-side.
   */
  


loadCommunityCounts(): void {

  this.communityCountsLoading = true;

  const casteUrl =
    `${environment.apiUrl}/masters/castes`;

  const countUrl =
    `${environment.apiUrl}/profile/community-counts`;

  // ==========================================
  // STEP 1: LOAD CASTE MASTER
  // ==========================================

  this.http.get<{
    success: boolean;
    data: Array<{
      _id: string;
      nameEn: string;
      nameTa: string;
    }>;
  }>(casteUrl).subscribe({

    next: (casteResponse) => {

      // ==========================================
      // STEP 2: LOAD COMMUNITY + GENDER COUNTS
      // ==========================================

      this.http.get<{
        success: boolean;
        counts: Record<string, number>;
        genderCounts: Record<string, {
          boys: number;
          girls: number;
        }>;
      }>(countUrl).subscribe({

        next: (countResponse) => {

          // EXISTING TOTAL COUNTS
          this.communityCounts =
            countResponse.counts || {};

          // NEW BOYS AND GIRLS COUNTS
          this.communityGenderCounts =
            countResponse.genderCounts || {};

          // ==========================================
          // BUILD DYNAMIC COMMUNITY CARDS
          // ==========================================

          const dynamicCommunities =
            (casteResponse.data || [])
              .filter(caste => caste.nameEn?.trim())
              .map(caste => {

                const key = caste.nameEn
                  .normalize('NFKC')
                  .trim()
                  .replace(/\s+/g, ' ')
                  .toLowerCase();

                return {
                  nameEn: caste.nameEn,
                  nameTa: caste.nameTa,
                  count: this.communityCounts[key] ?? 0
                };
              });

          // PRESERVE EXISTING COMMUNITY ARRAY
          this.communities.splice(
            0,
            this.communities.length,
            ...dynamicCommunities
          );

          this.communityCountsLoading = false;

          this.cdr.markForCheck();

          console.log(
            'Dynamic community counts:',
            this.communities
          );

        },

        error: (error) => {

          console.error(
            'Community counts error:',
            error
          );

          this.communityCountsLoading = false;
          this.cdr.markForCheck();
        }

      });

    },

    error: (error) => {

      console.error(
        'Caste master loading error:',
        error
      );

      this.communityCountsLoading = false;
      this.cdr.markForCheck();
    }

  });

}


getCommunityCount(name: string): number {
  return this.communityCounts[name.trim().toLowerCase()] ?? 0;
}


  
getCommunityGenderCount(
  name: string,
  gender: 'boys' | 'girls'
): number {

  const key = String(name || '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

  return this.communityGenderCounts[key]?.[gender] ?? 0;
}

  // ==========================================
  // HOME - OPPOSITE GENDER AFTER LOGIN
  // ==========================================

  get isMemberLoggedIn(): boolean {
    return this.auth.isLoggedIn();
  }

  // Show boys to guests and female members only.
  get showHomeBoys(): boolean {
    return !this.isMemberLoggedIn ||
      this.memberGender === 'female';
  }

  // Show girls to guests and male members only.
  get showHomeGirls(): boolean {
    return !this.isMemberLoggedIn ||
      this.memberGender === 'male';
  }

  // Community card navigation.
  getCommunityQueryParams(
    casteName: string
  ): Record<string, string> {

    if (
      this.isMemberLoggedIn &&
      this.searchRoute === '/profiles' &&
      this.memberGender
    ) {
      return {
        category: 'other-community',
        caste: casteName,
        gender: this.memberGender === 'male'
          ? 'female'
          : 'male'
      };
    }

    return {
      caste: casteName
    };
  }

ngOnInit(): void {

  if (!this.isBrowser) {
    return;
  }

  const savedLang =
    localStorage.getItem('tm_language') as Language | null;

  if (savedLang === 'en' || savedLang === 'ta') {
    this.currentLang = savedLang;
  }
if (this.auth.isLoggedIn()) {
  const token = localStorage.getItem('matrimony_token');

  this.auth.getUserFlowStatus()
    .pipe(timeout(8000))
    .subscribe({
      next: (res: any) => {
        if (localStorage.getItem('matrimony_token') !== token) return;

      // GET LOGGED-IN MEMBER GENDER
      const gender = String(
        res?.data?.gender || ''
      ).trim().toLowerCase();

      this.memberGender =
        gender === 'male' || gender === 'ஆண்'
          ? 'male'
          : gender === 'female' || gender === 'பெண்'
            ? 'female'
            : '';

        const approved =
          res?.success === true &&
          res?.data?.profileStatus === 'approved' &&
          res?.data?.isPublished === true;

this.dailyMatchesEligible =
  this.auth.isLoggedIn() &&
  approved &&
  !!this.memberGender;


if (this.dailyMatchesEligible) {
  this.loadDailyMatchMemberCaste();
}


        this.searchRoute = approved
          ? '/profiles'
          : '/free-search';

        this.cdr.markForCheck();
      },
      error: () => {
        this.searchRoute = '/free-search';
        this.cdr.markForCheck();
      }
    });
}
  window.addEventListener(
    'app-language-changed',
    this.handleLanguageChange
  );

  this.startHeroSlider();
  this.startWelcomeSlider();
  this.setupVisibilityHandling();

  // Load real community counts once
  this.loadCommunityCounts();
}


  ngAfterViewInit(): void {
    if (!this.isBrowser) return;
    this.initRevealAnimations();
  }

  ngOnDestroy(): void {
    if (!this.isBrowser) return;

    this.stopHeroSlider();
    this.stopWelcomeSlider();
    this.destroyRevealObserver();
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('app-language-changed', this.handleLanguageChange);
  }

private readonly handleLanguageChange = (event: Event): void => {
  const customEvent = event as CustomEvent<Language>;
  const lang = customEvent.detail;

  if (lang === 'en' || lang === 'ta') {
    this.currentLang = lang;
    this.cdr.detectChanges();

    setTimeout(() => {
      this.refreshRevealAnimations();
    }, 0);
  }
};
  showForm(type: Exclude<ActiveForm, 'none'>): void {
    this.activeForm = type;
  }

  closeForm(): void {
    this.activeForm = 'none';
  }

openDailyMatchProfile(profileCode: string): void {
  if (!this.dailyMatchesEligible || !profileCode) {
    return;
  }

  this.closeDailyMatchesPopup();

  this.router.navigate([
    '/profile-view',
    profileCode
  ]);
}

  goToRegister(): void {
    this.router.navigate(['/register']);
  }

  startHeroSlider(): void {
    if (!this.isBrowser) return;

    this.stopHeroSlider();

    this.zone.runOutsideAngular(() => {
      this.heroIntervalId = setInterval(() => {
        this.zone.run(() => {
          this.currentSlide = this.getNextIndex(this.currentSlide, this.totalSlides);
        });
      }, this.heroSlideDelay);
    });
  }

  stopHeroSlider(): void {
    if (this.heroIntervalId !== null) {
      clearInterval(this.heroIntervalId);
      this.heroIntervalId = null;
    }
  }

  resetHeroSlider(): void {
    this.startHeroSlider();
  }

  nextSlide(): void {
    this.currentSlide = this.getNextIndex(this.currentSlide, this.totalSlides);
    this.resetHeroSlider();
  }

  prevSlide(): void {
    this.currentSlide = this.getPrevIndex(this.currentSlide, this.totalSlides);
    this.resetHeroSlider();
  }

  goToSlide(index: number): void {
    if (index < 0 || index >= this.totalSlides || index === this.currentSlide) {
      return;
    }
    this.currentSlide = index;
    this.resetHeroSlider();
  }

  startWelcomeSlider(): void {
    if (!this.isBrowser) return;

    this.stopWelcomeSlider();

    this.zone.runOutsideAngular(() => {
      this.welcomeIntervalId = setInterval(() => {
        this.zone.run(() => {
          this.welcomeCurrentSlide = this.getNextIndex(
            this.welcomeCurrentSlide,
            this.welcomeSlidesCount
          );
        });
      }, this.welcomeSlideDelay);
    });
  }

  stopWelcomeSlider(): void {
    if (this.welcomeIntervalId !== null) {
      clearInterval(this.welcomeIntervalId);
      this.welcomeIntervalId = null;
    }
  }

  initRevealAnimations(): void {
    if (!this.isBrowser || typeof IntersectionObserver === 'undefined') {
      return;
    }
    

    const revealElements =
      (this.elementRef.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.reveal');

    if (!revealElements.length) return;

    this.destroyRevealObserver();

    this.revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const target = entry.target as HTMLElement;
          if (entry.isIntersecting) {
            target.classList.add('active');
          }
        });
      },
      {
        threshold: 0.15,
        rootMargin: '0px 0px -40px 0px'
      }
    );

    revealElements.forEach((element) => {
      this.revealObserver?.observe(element);
    });
  }
private refreshRevealAnimations(): void {
  if (!this.isBrowser) return;

  this.destroyRevealObserver();

  const revealElements =
    (this.elementRef.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.reveal');

  revealElements.forEach((element) => {
    element.classList.add('active');
  });

  this.initRevealAnimations();
}
  private destroyRevealObserver(): void {
    if (this.revealObserver) {
      this.revealObserver.disconnect();
      this.revealObserver = null;
    }
  }

  private setupVisibilityHandling(): void {
    if (!this.isBrowser) return;
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private readonly handleVisibilityChange = (): void => {
    if (!this.isBrowser) return;

    if (document.hidden) {
      this.stopHeroSlider();
      this.stopWelcomeSlider();
      return;
    }

    this.startHeroSlider();
    this.startWelcomeSlider();
  };

  private getNextIndex(current: number, total: number): number {
    return (current + 1) % total;
  }

  private getPrevIndex(current: number, total: number): number {
    return (current - 1 + total) % total;
  }


  

showAllDesktopCommunities = false;
showAllMobileCommunities = false;

get visibleCommunities(): MatrimonyCommunity[] {
  const communities = this.filteredCommunities;

  // Show all matching results while searching
  if (this.communitySearch.trim()) {
    return communities;
  }

  // Server-side rendering: use the collapsed desktop count
  if (!this.isBrowser) {
    return communities.slice(0, 12);
  }

  // Desktop: 4 columns × 3 rows
  if (window.innerWidth > 880) {
    return this.showAllDesktopCommunities
      ? communities
      : communities.slice(0, 12);
  }

  // Mobile: 3 columns × 2 rows
  return this.showAllMobileCommunities
    ? communities
    : communities.slice(0, 6);
}

toggleDesktopCommunities(): void {
  this.showAllDesktopCommunities =
    !this.showAllDesktopCommunities;
}

toggleMobileCommunities(): void {
  this.showAllMobileCommunities =
    !this.showAllMobileCommunities;
}





selectedCommunity: MatrimonyCommunity | null = null;

readonly communities: MatrimonyCommunity[] = [];
get filteredCommunities(): MatrimonyCommunity[] {
  const query = this.communitySearch
    .trim()
    .toLocaleLowerCase();

  if (!query) {
    return this.communities;
  }

  return this.communities.filter(community =>
    community.nameEn.toLocaleLowerCase().includes(query) ||
    community.nameTa.toLocaleLowerCase().includes(query)
  );
}

onCommunitySearch(value: string): void {
  this.communitySearch = value;
}

selectCommunity(community: MatrimonyCommunity): void {
  this.selectedCommunity =
    this.selectedCommunity?.nameEn === community.nameEn
      ? null
      : community;
}



}