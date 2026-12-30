import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { LanguageService } from '../core/services/language.service';
import { AstroService } from '../services/astro.service';
import { MasterService } from '../services/master.service';
import { SnackbarService } from '../shared/snackbar.service';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import { profileGalleryUrls, profileMediaUrl } from '../shared/profile-media';
import { PhotoLightbox } from '../shared/photo-lightbox/photo-lightbox';
import { publicDisplayValue, categoryKey } from '../shared/public-value-dictionary';
type LangText = {
  en: string;
  ta: string;
};

interface ProfileViewItem {
  id: string;
  profileImage: string;
  galleryImages: string[];
  videoUrl: string;

  fullName: LangText;
  gender: LangText;
  dob: string;
  age: number;
  maritalStatus: LangText;
childrenStatus: string;
childrenDetails: string;
kalappuThirumanam: string;
kalappuThirumanamDetails: LangText;
handicapStatus: string;
handicapDetails: LangText;
subCaste: LangText;
  mobile: string;
  additionalMobile: string;
  email: string;
  height: string;
  weight: string;
  religion: LangText;
  caste: LangText;

fatherName: LangText;
motherName: LangText;
fatherOccupation: LangText;
motherOccupation: LangText;
siblings: LangText;
marriedBrothers: string;
unmarriedBrothers: string;
marriedSisters: string;
unmarriedSisters: string;
kudumbaNilai: LangText;
poorvegam: LangText;
iruppidam: LangText;
  education: LangText;
  job: LangText;
  company: LangText;
  workPlace: LangText;
  salary: string;

  address: LangText;
  city: LangText;
  state: LangText;
  country: LangText;

  horoscopeImage: string;
  rasi: LangText;
  nakshatra: LangText;
  lagnam: LangText;
  gothram: LangText;
  dhosham: LangText;
  birthTime: string;
  birthPlace: LangText;
thisai: LangText;
thisaiIruppu: LangText;
paatham: LangText;
sothukal: LangText;
kuladeivam: LangText;
  about: LangText;
  partnerExpectation: LangText;
noCastePreference: boolean;
  rasiChart: string[];
  amsamChart: string[];
}

@Component({
  selector: 'app-profile-view',
  standalone: true,
  imports: [CommonModule, PhotoLightbox],
  templateUrl: './profile-view.html',
  styleUrls: ['./profile-view.scss', './profile-view.responsive.scss']
})
export class ProfileView implements OnInit {
  // UI-only selected detail panel. Does not change member access or credits.
  activeDetailTab: 'basic' | 'family' | 'horoscope' | 'contact' = 'basic';
  app = inject(LanguageService);
  route = inject(ActivatedRoute);
  router = inject(Router);
  cdr = inject(ChangeDetectorRef);
  astroService = inject(AstroService);
  masterService = inject(MasterService);
snackbar = inject(SnackbarService);
http = inject(HttpClient);
apiUrl = environment.apiUrl;
  unlocked = false;
  showHoroscope = false;
  selectedPlan = '';
  selectedProfileId = '';
  isLoading = false;
openFullPhoto = false;
get permittedPhotos(): string[] { return [this.profile?.profileImage, ...(this.profile?.galleryImages || [])].filter((x):x is string=>!!x); }
selectedPhotoUrl = '';
openGalleryPopup = false;
currentGalleryIndex = 0;
openVideoFull = false;
  profile: ProfileViewItem | null = null;
  astroMatch: any = null;
  loadedProfileRow: any = null;
alreadySent = false;
alreadyShortlisted = false;
interestStatus = '';
planetShortMap: Record<string, string> = {
    '1': 'வி',
    '2': 'கே',
    '3': 'ல',
    '4': 'செ',
    '5': 'பு',
    '6': 'சந்',
    '7': 'ரா',
    '8': 'ச',
    '9': 'சூ',
    '10': 'சுக்',
    '11': 'மா',
    '12': 'வ'
  };
openPhoto(photoUrl?: string) {
  const images = this.permittedPhotos;
  const chosen = photoUrl ? images.indexOf(photoUrl) : 0;
  this.currentGalleryIndex = Math.max(0, chosen);
  this.openGalleryPopup = false;
  this.openFullPhoto = images.length > 0;
}

private getMemberHeaders(): {
  Authorization: string;
} {
  const token = localStorage.getItem('matrimony_token');

  return {
    Authorization: `Bearer ${token || ''}`
  };
}
closePhoto() {
  this.openFullPhoto = false;
  this.selectedPhotoUrl = '';
}
openAdditionalPhotos() {
  this.openGalleryPopup = true;
}

closeAdditionalPhotos() {
  this.openGalleryPopup = false;
}
openVideoPopup() {
  this.openVideoFull = true;
}

closeVideoPopup() {
  this.openVideoFull = false;
}
openPhotoFromGallery(photoUrl: string) {
  this.openPhoto(photoUrl);
}
showNextPhoto() {

  if (!this.profile?.galleryImages?.length) return;

  const images = this.profile.galleryImages;

  this.currentGalleryIndex =
    (this.currentGalleryIndex + 1) % images.length;

  this.selectedPhotoUrl =
    images[this.currentGalleryIndex];

  this.cdr.detectChanges();
}

showPrevPhoto() {

  if (!this.profile?.galleryImages?.length) return;

  const images = this.profile.galleryImages;

  this.currentGalleryIndex =
    (this.currentGalleryIndex - 1 + images.length) %
    images.length;

  this.selectedPhotoUrl =
    images[this.currentGalleryIndex];

  this.cdr.detectChanges();
}
  get currentLang(): 'en' | 'ta' {
    return this.app.currentLang;
  }

  async ngOnInit(): Promise<void> {
    const params = this.route.snapshot.queryParamMap;

    // URL query parameters must never grant access to premium details.
    this.unlocked = false;
   
    this.selectedPlan = params.get('selectedPlan') || '';

this.selectedProfileId = (
  this.route.snapshot.paramMap.get('code') ||
  params.get('profileId') ||
  ''
).trim();

// Remove the long search-state parameter from the URL.
// Preserve other query parameters and browser history.
if (params.has('s')) {
  await this.router.navigate([], {
    relativeTo: this.route,
    queryParams: { s: null },
    queryParamsHandling: 'merge',
    replaceUrl: true
  });
}

await this.loadProfile();

   if (typeof window !== 'undefined') {
  (window as any).activeProfileViewComponent = this;
}
  }

private asLangText(value: string | null | undefined): LangText {
  const text = value?.trim() || '';

  return {
    en: text,
    ta: text
  };
}

getPlanetShort(value: any): string {
    if (value === null || value === undefined || value === '') return '';

    const parts = String(value)
      .split(',')
      .map(v => v.trim())
      .filter(Boolean);

    if (!parts.length) return '';

    return parts
      .map(v => this.planetShortMap[v] || v)
      .join(' ');
  }

  private formatHeight(row: any): string {
    if (row?.height_text) return row.height_text;
    if (row?.height_cm) return `${row.height_cm} cm`;
    return '';
  }

  private formatWeight(row: any): string {
    if (row?.weight_text) return row.weight_text;
    if (row?.weight_kg) return `${row.weight_kg} kg`;
    return '';
  }

  private formatSalary(row: any): string {
    if (row?.salary_text) return row.salary_text;
    if (row?.salary_amount) {
      return `${row.salary_currency || 'INR'} ${row.salary_amount}`;
    }
    return '';
  }

  private toChartArray(value: any): string[] {
    if (Array.isArray(value)) {
      return Array.from({ length: 12 }, (_, i) => String(value[i] ?? ''));
    }

    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) {
          return Array.from({ length: 12 }, (_, i) => String(parsed[i] ?? ''));
        }
      } catch {
        return Array(12).fill('');
      }
    }

    return Array(12).fill('');
  }

private normalizeGalleryImages(row: any): string[] {

  // additional_image_urls
  if (Array.isArray(row?.additional_image_urls)) {
    return row.additional_image_urls
      .filter((item: any) => !!item)
      .map((item: any) => String(item));
  }

  // additional_image_urls string JSON
  if (typeof row?.additional_image_urls === 'string') {
    try {
      const parsed = JSON.parse(row.additional_image_urls);

      if (Array.isArray(parsed)) {
        return parsed
          .filter((item: any) => !!item)
          .map((item: any) => String(item));
      }
    } catch {}
  }

  // gallery_images
  if (Array.isArray(row?.gallery_images)) {
    return row.gallery_images
      .filter((item: any) => !!item)
      .map((item: any) => String(item));
  }

  // additional_images
  if (Array.isArray(row?.additional_images)) {
    return row.additional_images
      .filter((item: any) => !!item)
      .map((item: any) => String(item));
  }

  // image_urls
  if (Array.isArray(row?.image_urls)) {
    return row.image_urls
      .filter((item: any) => !!item)
      .map((item: any) => String(item));
  }

  // image_urls string JSON
  if (typeof row?.image_urls === 'string') {
    try {
      const parsed = JSON.parse(row.image_urls);

      if (Array.isArray(parsed)) {
        return parsed
          .filter((item: any) => !!item)
          .map((item: any) => String(item));
      }
    } catch {}
  }

  return [];
}

  private formatDateForApi(dateStr: string): string {
    const value = String(dateStr || '').trim();
    if (!value) return '';

    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return value;
    }

    const slashParts = value.split('/');
    if (slashParts.length === 3) {
      const [dd, mm, yyyy] = slashParts.map(part => part.trim());
      if (yyyy && mm && dd) {
        return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
      }
    }

    const dashParts = value.split('-');
    if (dashParts.length === 3) {
      const [dd, mm, yyyy] = dashParts.map(part => part.trim());
      if (yyyy && yyyy.length === 4 && mm && dd) {
        return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
      }
    }

    return value;
  }

  private normalizePlaceForApi(value: string | null | undefined): string {
    const text = String(value || '').trim().toLowerCase();
    if (!text) return '';
    return text.replace(/\b\w/g, (char) => char.toUpperCase());
  }

  private normalizeTimeForApi(value: string | null | undefined): string {
    const text = String(value || '').trim();
    if (!text) return '';

    const parts = text.split(':');
    if (parts.length >= 2) {
      const hh = String(parts[0] || '').padStart(2, '0');
      const mm = String(parts[1] || '').padStart(2, '0');
      return `${hh}:${mm}`;
    }

    return text;
  }
private textValue(value: any): string {
  if (!value) return '';

  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }

  if (typeof value === 'object') {
    return value.ta || value.en || '';
  }

  return '';
}
  private mapRowToProfile(row: any): ProfileViewItem {
    return {
      id: String(row.profile_code || row.user_id || row.profile_id || ''),

profileImage:
  profileMediaUrl(row.media?.profileImage || row.profile_image_url) ||
  (
    ['female', 'woman', 'bride', 'பெண்', 'மணமகள்'].includes(
      String(row.basic?.gender || row.gender_text || '')
        .trim()
        .toLowerCase()
    )
      ? 'assets/women avathar.avif'
      : 'assets/men avathar.avif'
  ),

galleryImages: profileGalleryUrls(row.media?.gallery?.length ? row.media.gallery : this.normalizeGalleryImages(row)),
videoUrl: profileMediaUrl(row.media?.video || row.video_url),

      fullName: {
  en: row.basic?.fullName?.en || row.full_name || '',
  ta: row.basic?.fullName?.ta || row.full_name_ta || row.basic?.fullName?.en || ''
},
gender: {
  en: row.basic?.gender || row.gender_text || '',
  ta: (row.basic?.gender || row.gender_text) === 'Male'
    ? 'ஆண்'
    : (row.basic?.gender || row.gender_text) === 'Female'
      ? 'பெண்'
      : row.basic?.gender || row.gender_text || ''
},
dob: row.basic?.dob || row.dob || '',
age: Number(row.basic?.age || row.age || 0),
maritalStatus: {
  en: row.personal?.maritalStatus || row.marital_status_text || '',
  ta: row.personal?.maritalStatus || row.marital_status_text_ta || row.marital_status_text || ''
},
childrenStatus: row.personal?.childrenStatus ?? row.children_status ?? false,
childrenDetails:
  row.personal?.childrenDetails?.ta ||
  row.personal?.childrenDetails?.en ||
  row.children_details ||
  '',
kalappuThirumanam: row.personal?.kalappuThirumanam ?? row.kalappu_thirumanam ?? false,
kalappuThirumanamDetails: {
  en: row.personal?.kalappuThirumanamDetails?.en || row.kalappu_thirumanam_details || '',
  ta: row.personal?.kalappuThirumanamDetails?.ta || row.kalappu_thirumanam_details_ta || row.kalappu_thirumanam_details || ''
},
handicapStatus: row.personal?.handicapStatus ?? row.handicap_status ?? row.handicap ?? false,
handicapDetails: {
  en: row.personal?.handicapDetails?.en || row.handicap_details || '',
  ta: row.personal?.handicapDetails?.ta || row.handicap_details_ta || row.handicap_details || ''
},
subCaste: {
  en: this.textValue(row.religion?.subCaste),
  ta: this.textValue(row.religion?.subCaste)
},
height: this.textValue(row.personal?.height) || this.formatHeight(row),
weight: this.textValue(row.personal?.weight) || this.formatWeight(row),

mobile: row.basic?.mobile || row.mobile || '',
additionalMobile: Array.isArray(row.basic?.additionalMobile)
  ? row.basic.additionalMobile.join(', ')
  : row.basic?.additionalMobile || row.additional_mobile || '',
email: row.basic?.email || row.email || '',
religion: {
  en: row.religion?.religion || row.religion_text || '',
  ta: row.religion?.religion || row.religion_text_ta || row.religion_text || ''
},


caste: {
  en:
    row.religion?.casteId?.nameEn ||
    row.religion?.caste ||
    row.caste_text ||
    '',

  ta:
    row.religion?.casteId?.nameTa ||
    row.caste_text_ta ||
    row.religion?.caste ||
    row.caste_text ||
    ''
},


fatherName: {
  en: row.family?.fatherName?.en || row.father_name || '',
  ta: row.family?.fatherName?.ta || row.father_name_ta || row.family?.fatherName?.en || row.father_name || ''
},

motherName: {
  en: row.family?.motherName?.en || row.mother_name || '',
  ta: row.family?.motherName?.ta || row.mother_name_ta || row.family?.motherName?.en || row.mother_name || ''
},

fatherOccupation: {
  en: this.textValue(row.family?.fatherOccupation),
  ta: this.textValue(row.family?.fatherOccupation)
},
motherOccupation: {
  en: this.textValue(row.family?.motherOccupation),
  ta: this.textValue(row.family?.motherOccupation)
},

siblings: { en: '', ta: '' },

marriedBrothers: row.family?.marriedBrothers ?? '',
unmarriedBrothers: row.family?.unmarriedBrothers ?? '',
marriedSisters: row.family?.marriedSisters ?? '',
unmarriedSisters: row.family?.unmarriedSisters ?? '',

kudumbaNilai: {
  en: row.family?.kudumbaNilai?.en || '',
  ta: row.family?.kudumbaNilai?.ta || row.family?.kudumbaNilai?.en || ''
},

poorvegam: {
  en: row.family?.poorvegam?.en || row.poorvegam || '',
  ta: row.family?.poorvegam?.ta || row.poorvegam_ta || row.family?.poorvegam?.en || row.poorvegam || ''
},

iruppidam: {
  en: row.family?.iruppidam?.en || row.iruppidam || '',
  ta: row.family?.iruppidam?.ta || row.iruppidam_ta || row.family?.iruppidam?.en || row.iruppidam || ''
},
education: {
  en: row.educationCareer?.education || row.education_text || '',
  ta: row.educationCareer?.education || row.education_text_ta || row.education_text || ''
},
job: {
  en: this.textValue(row.educationCareer?.job || row.occupation_text),
  ta: this.textValue(row.educationCareer?.job || row.occupation_text)
},
company: {
  en: this.textValue(row.educationCareer?.company),
  ta: this.textValue(row.educationCareer?.company)
},
workPlace: {
  en: this.textValue(row.educationCareer?.workPlace),
  ta: this.textValue(row.educationCareer?.workPlace)
},
salary:
  row.educationCareer?.salary?.ta ||
  row.educationCareer?.salary?.en ||
  this.formatSalary(row),
address: {
  en: row.address?.address?.en || row.address_line || '',
  ta: row.address?.address?.ta || row.address?.address?.en || row.address_line_ta || ''
},

city: {
  en:
    row.address?.city?.en ||
    row.city_text ||
    (typeof row.address?.city === 'string'
      ? row.address.city
      : row.address?.city?.ta) ||
    '',

  ta:
    row.address?.city?.ta ||
    row.city_text_ta ||
    (typeof row.address?.city === 'string'
      ? row.address.city
      : row.address?.city?.en) ||
    row.city_text ||
    ''
},

state: {
  en:
    row.address?.state?.en ||
    row.state_text ||
    (typeof row.address?.state === 'string'
      ? row.address.state
      : row.address?.state?.ta) ||
    '',

  ta:
    row.address?.state?.ta ||
    row.state_text_ta ||
    (typeof row.address?.state === 'string'
      ? row.address.state
      : row.address?.state?.en) ||
    row.state_text ||
    ''
},

country: {
  en: row.address?.country || row.country_text || '',
  ta: row.address?.country || row.country_text_ta || row.country_text || ''
},
horoscopeImage: row.astrology?.horoscopeFile || row.horoscope_file_url || '',


rasi: {
  en: row.astrology?.rasiId?.nameEn || row.astrology?.rasi || row.rasi_text || '',
  ta: row.astrology?.rasiId?.nameTa || row.astrology?.rasi || row.rasi_text || ''
},

nakshatra: {
  en: row.astrology?.nakshatraId?.nameEn || row.astrology?.nakshatra || row.nakshatra_text || '',
  ta: row.astrology?.nakshatraId?.nameTa || row.astrology?.nakshatra || row.nakshatra_text || ''
},

lagnam: {
  en: row.astrology?.lagnamId?.nameEn || row.astrology?.lagnam || row.lagnam_text || '',
  ta: row.astrology?.lagnamId?.nameTa || row.astrology?.lagnam || row.lagnam_text || ''
},


gothram: {
  en: row.religion?.gothram?.en || row.gothram || '',
  ta: row.religion?.gothram?.ta || row.gothram_ta || row.gothram || ''
},

dhosham: {
  en: row.astrology?.dhosham || row.dhosham_text || '',
  ta: row.astrology?.dhosham?.ta || row.dhosham_text_ta || (typeof row.astrology?.dhosham === 'string' ? row.astrology.dhosham : row.astrology?.dhosham?.en) || row.dhosham_text || ''
},

birthTime: row.basic?.birthTime || row.birth_time || '',

birthPlace: {
  en: this.textValue(row.astrology?.birthPlace || row.birth_place),
  ta: row.astrology?.birthPlace?.ta ||
      row.birth_place_ta ||
      (typeof row.astrology?.birthPlace === 'string'
        ? row.astrology.birthPlace
        : row.astrology?.birthPlace?.en) ||
      row.birth_place ||
      ''
},

thisai: {
  en:
    this.textValue(row.astrology?.thisai) ||
    (
      row.astrology?.thisaiYear ||
      row.astrology?.thisaiMonth ||
      row.astrology?.thisaiDay
        ? `${row.astrology?.thisaiYear || '00'} Y ${row.astrology?.thisaiMonth || '00'} M ${row.astrology?.thisaiDay || '00'} D`
        : ''
    ),
ta:
  row.astrology?.thisai?.ta ||
  row.thisai_ta ||
  (typeof row.astrology?.thisai === 'string'
    ? row.astrology.thisai
    : row.astrology?.thisai?.en) ||
    (
      row.astrology?.thisaiYear ||
      row.astrology?.thisaiMonth ||
      row.astrology?.thisaiDay
        ? `${row.astrology?.thisaiYear || '00'} வருடம் ${row.astrology?.thisaiMonth || '00'} மாதம் ${row.astrology?.thisaiDay || '00'} நாள்`
        : ''
    )
},


thisaiIruppu: {
  en:
    row.astrology?.thisaiIruppuId?.nameEn ||
    row.astrology?.thisaiIruppu ||
    row.thisai_iruppu ||
    '',

  ta:
    row.astrology?.thisaiIruppuId?.nameTa ||
    row.thisai_iruppu_ta ||
    row.astrology?.thisaiIruppu ||
    row.thisai_iruppu ||
    ''
},

paatham: {
  en: row.astrology?.paatham?.en || row.paatham || '',
  ta: row.astrology?.paatham?.ta || row.paatham_ta || row.astrology?.paatham?.en || row.paatham || ''
},

sothukal: {
  en: row.family?.sothukal?.en || row.sothukal || '',
  ta: row.family?.sothukal?.ta || row.sothukal_ta || row.family?.sothukal?.en || row.sothukal || ''
},

kuladeivam: {
  en: row.family?.kuladeivam?.en || row.kuladeivam || '',
  ta: row.family?.kuladeivam?.ta || row.kuladeivam_ta || row.family?.kuladeivam?.en || row.kuladeivam || ''
},
about: {
  en: row.extras?.aboutMe?.en || row.about_me || '',
  ta: row.extras?.aboutMe?.ta || row.about_me_ta || row.extras?.aboutMe?.en || row.about_me || ''
},

partnerExpectation: {
  en: this.textValue(row.extras?.partnerExpectation || row.partner_expectation),
  ta: this.textValue(row.extras?.partnerExpectation || row.partner_expectation)
},

noCastePreference:
  row.religion?.noCastePreference === true ||
  row.no_caste_preference === true ||
  row.no_caste_preference === 'true' ||
  row.no_caste_preference === 'Yes',

rasiChart: this.toChartArray(row.astrology?.rasiChart || row.rasi_chart),
amsamChart: this.toChartArray(row.astrology?.amsamChart || row.amsam_chart)
    };
  }

  private isNumericValue(value: string): boolean {
    return /^[0-9]+$/.test(value);
  }

  private isUuidValue(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  }

private getStoredLoggedInUser(): any | null {
  try {
    const raw =
      localStorage.getItem('matrimony_user') ||
      localStorage.getItem('user') ||
      localStorage.getItem('loggedInUser');

    if (!raw) return null;

    const user = JSON.parse(raw);

    const userId =
      user.user_id ||
      user._id ||
      user.id ||
      user.userId ||
      user.data?._id ||
      user.data?.id ||
      user.data?.user_id;

    return {
      ...user,
      user_id: userId
    };
  } catch {
    return null;
  }
}

  private normalizeGender(value: string | null | undefined): string {
    return String(value || '').trim().toLowerCase();
  }

  private hasRequiredAstroData(row: any): boolean {
    return !!(
      row &&
      String(row.dob || '').trim() &&
      String(row.birth_time || '').trim() &&
      String(row.birth_place || '').trim()
    );
  }

// async loadAstroMatch(): Promise<void> {
//   try {
//     this.astroMatch = null;

//     const loggedInUser = this.getStoredLoggedInUser();

//     if (!loggedInUser?.user_id) {
//       console.log('NO LOGGED USER');
//       return;
//     }

//     if (!this.loadedProfileRow) {
//       console.log('NO VIEWED PROFILE');
//       return;
//     }

//       .from('user_profiles')
//       .select('*')
//       .eq('user_id', loggedInUser.user_id)
//       .maybeSingle();

//     if (error) throw error;

//     if (!myProfile) {
//       console.log('MY PROFILE NOT FOUND');
//       return;
//     }

//     const myGender = this.normalizeGender(myProfile.gender_text);
//     const targetGender = this.normalizeGender(this.loadedProfileRow.gender_text);

//     console.log('MY GENDER:', myGender);
//     console.log('TARGET GENDER:', targetGender);

//     if (!myGender || !targetGender) {
//       this.snackbar.error('Gender missing for astrology match');
//       return;
//     }

//     if (myGender === targetGender) {
//       this.snackbar.error('Astrology match needs one male and one female profile');
//       return;
//     }

//     if (!this.hasRequiredAstroData(myProfile)) {
//       console.log('MY PROFILE ASTRO DATA MISSING', myProfile);
//       return;
//     }

//     if (!this.hasRequiredAstroData(this.loadedProfileRow)) {
//       console.log('VIEWED PROFILE ASTRO DATA MISSING', this.loadedProfileRow);
//       this.snackbar.error('Viewed profile DOB, Birth Time or Birth Place is missing');
//       return;
//     }

//     const maleProfile =
//       myGender === 'male' ? myProfile : this.loadedProfileRow;

//     const femaleProfile =
//       myGender === 'female' ? myProfile : this.loadedProfileRow;

//     const malePayload = {
//       date_of_birth: this.formatDateForApi(maleProfile.dob),
//       time_of_birth: this.normalizeTimeForApi(maleProfile.birth_time),
//       place: this.normalizePlaceForApi(maleProfile.birth_place)
//     };

//     const femalePayload = {
//       date_of_birth: this.formatDateForApi(femaleProfile.dob),
//       time_of_birth: this.normalizeTimeForApi(femaleProfile.birth_time),
//       place: this.normalizePlaceForApi(femaleProfile.birth_place)
//     };

//     console.log('MALE PAYLOAD:', malePayload);
//     console.log('FEMALE PAYLOAD:', femalePayload);

//     const result = await this.astroService.getMatch(
//       malePayload,
//       femalePayload
//     );

//     console.log('PROKERALA RESULT:', result);

//     this.astroMatch = result || null;
//     this.cdr.detectChanges();

//   } catch (error) {
//     console.error('PROKERALA ERROR:', error);
//     this.snackbar.error('Failed to load astrology match');
//     this.astroMatch = null;
//     this.cdr.detectChanges();
//   }
// }

  contactUnlocked = false;
  unlockingContact = false;
  
// Custom Contact Unlock Popup
showContactUnlockPopup = false;

openContactUnlockPopup(): void {
  if (this.unlockingContact || this.contactUnlocked) {
    return;
  }

  this.showContactUnlockPopup = true;
}

closeContactUnlockPopup(): void {
  if (this.unlockingContact) {
    return;
  }

  this.showContactUnlockPopup = false;
}


async unlockContact(): Promise<void> {
  if (this.unlockingContact || this.contactUnlocked) {
    return;
  }

if (!this.unlocked || !this.selectedProfileId) {

  this.snackbar.info(
    this.currentLang === 'ta'
      ? 'மொபைல் நம்பர் மற்றும் முகவரியை பார்க்க உங்கள் மெம்பர்ஷிப் ஆக்டிவாக இருக்க வேண்டும். உங்கள் மெம்பர்ஷிப் பிளானை சரிபார்க்கவும்.'
      : 'An active membership is required to unlock the mobile number and address. Please check your membership plan.',

    this.currentLang === 'ta'
      ? 'மெம்பர்ஷிப் தேவை'
      : 'Membership required'
  );

  return;
}



  this.unlockingContact = true;

  try {
    const response: any = await firstValueFrom(
      this.http.post(
        `${this.apiUrl}/profile-access/contact`,
        {
          viewedProfileId: this.selectedProfileId
        },
        {
          headers: this.getMemberHeaders()
        }
      )
    );

    if (
      response?.success !== true ||
      response?.contactUnlocked !== true
    ) {
      throw new Error('Contact unlock failed');
    }

    await this.loadProfile();

if (this.contactUnlocked) {

  this.showContactUnlockPopup = false;

  this.snackbar.success(
    this.currentLang === 'ta'
      ? 'இந்த வரனின் தொடர்பு விவரங்கள் வெற்றிகரமாக அன்லாக் செய்யப்பட்டுள்ளது. இப்போது மொபைல் நம்பர் மற்றும் முழு முகவரியை பார்க்கலாம்.'
      : 'Contact details have been successfully unlocked. You can now view the mobile number and full address of this profile.',

    this.currentLang === 'ta'
      ? 'தொடர்பு விவரங்கள் அன்லாக் செய்யப்பட்டது!'
      : 'Contact details unlocked!'
  );

}

} catch (error: any) {

  const code = error?.error?.code || '';

  const message =
    code === 'PROFILE_VIEW_LIMIT_REACHED'
      ? (
          this.currentLang === 'ta'
            ? 'உங்கள் காண்டாக்ட் கிரெடிட்ஸ் அனைத்தும் முடிந்துவிட்டது. மேலும் தொடர்பு விவரங்களை பார்க்க உங்கள் மெம்பர்ஷிப் பிளானை சரிபார்க்கவும் அல்லது எங்கள் சப்போர்ட் டீமை தொடர்பு கொள்ளுங்கள்.'
            : 'You have used all your available contact credits. Please check your membership plan or contact our support team.'
        )
      : code === 'NO_ACTIVE_PLAN'
      ? (
          this.currentLang === 'ta'
            ? 'தொடர்பு விவரங்களை பார்க்க உங்கள் மெம்பர்ஷிப் ஆக்டிவாக இருக்க வேண்டும். உங்கள் மெம்பர்ஷிப் பிளானை சரிபார்க்கவும்.'
            : 'An active membership is required to unlock contact details. Please check your membership plan.'
        )
      : (
          this.currentLang === 'ta'
            ? 'தற்போது தொடர்பு விவரங்களை அன்லாக் செய்ய முடியவில்லை. மீண்டும் முயற்சி செய்வதற்கு முன் உங்கள் கிரெடிட்ஸ் மற்றும் தொடர்பு விவரங்களை சரிபார்க்கவும்.'
            : 'Unable to unlock contact details at the moment. Please check your remaining credits and contact details before trying again.'
        );

  const title =
    code === 'PROFILE_VIEW_LIMIT_REACHED'
      ? (
          this.currentLang === 'ta'
            ? 'காண்டாக்ட் கிரெடிட்ஸ் முடிந்துவிட்டது'
            : 'Contact credits exhausted'
        )
      : code === 'NO_ACTIVE_PLAN'
      ? (
          this.currentLang === 'ta'
            ? 'மெம்பர்ஷிப் தேவை'
            : 'Membership required'
        )
      : (
          this.currentLang === 'ta'
            ? 'அன்லாக் செய்ய முடியவில்லை'
            : 'Unable to unlock contact details'
        );

  this.snackbar.warning(message, title);

  } finally {
    this.unlockingContact = false;
    this.cdr.detectChanges();
  }
}

private async recordProfileView(viewedProfileId: string): Promise<void> {
  if (!viewedProfileId) return;

  try {
    await firstValueFrom(
      this.http.post(
        
`${this.apiUrl}/profile-views`,

        { viewedProfileId },
        { headers: this.getMemberHeaders() }
      )
    );
  } catch (error) {
    console.error('Profile view history error:', error);
  }
}

private async loadFreeShortlistPreview(): Promise<boolean> {
  const response: any = await firstValueFrom(
    this.http.get<any>(`${this.apiUrl}/profile`)
      .pipe(timeout(10000))
  );

  const rows = Array.isArray(response?.data)
    ? response.data
    : [];

  const row = rows.find(
    (item: any) =>
      String(item.profile_code || '').toLowerCase() ===
      this.selectedProfileId.toLowerCase()
  );

  if (!row?.profile_id) return false;

  this.loadedProfileRow = { _id: row.profile_id };

  // Only publicly permitted profile information
  this.profile = this.mapRowToProfile({
    profile_code: row.profile_code,
    profile_image_url: row.profile_image_url,
    full_name: row.full_name,
    full_name_ta: row.full_name_ta,
    age: row.age,
    gender_text: row.gender_text,
    marital_status_text: row.marital_status_text,
    religion_text: row.religion_text,
    caste_text: row.caste_text,
    city_text: row.city_text
  });

  this.unlocked = false;
  this.contactUnlocked = false;

  return true;
}

  async loadProfile(): Promise<void> {
    this.isLoading = true;
    this.profile = null;
    this.astroMatch = null;
    this.loadedProfileRow = null;
    this.cdr.detectChanges();

    try {
      // if (!this.unlocked) {
      //   alert('Profile access not allowed');
      //   this.router.navigate(['/profiles']);
      //   return;
      // }

 if (!this.selectedProfileId) {

  this.snackbar.warning(
    this.currentLang === 'ta'
      ? 'நீங்கள் தேர்வு செய்த வரனின் பயோடேட்டாவை திறக்க முடியவில்லை. வரன்கள் பட்டியலுக்கு சென்று மீண்டும் வரனை தேர்வு செய்யுங்கள்.'
      : 'Unable to open the selected profile. Please return to the profiles list and select a profile again.',

    this.currentLang === 'ta'
      ? 'பயோடேட்டாவை திறக்க முடியவில்லை'
      : 'Unable to open profile'
  );

  this.router.navigate(['/profiles']);

  return;
}

const res: any = await firstValueFrom(
this.http.get(
  `${this.apiUrl}/profile/view/${encodeURIComponent(this.selectedProfileId)}`,
  {
    headers: this.getMemberHeaders()
  }
)
);


if (
  res?.success !== true ||
  res?.profileUnlocked !== true ||
  !res?.profile
) {
  this.unlocked = false;
  this.contactUnlocked = false;
  this.profile = null;
  this.loadedProfileRow = null;

this.snackbar.warning(
  this.currentLang === 'ta'
    ? 'இந்த வரனின் முழு பயோடேட்டா விவரங்களை தற்போது பார்க்க முடியவில்லை. உங்கள் மெம்பர்ஷிப் பிளானை சரிபார்க்கவும். அடிப்படை பயோடேட்டா விவரங்களை இலவசமாக பார்க்கலாம்.'
    : 'Full biodata details are currently unavailable. Please check your membership plan. You can still view the basic biodata details for free.',

  this.currentLang === 'ta'
    ? 'முழு பயோடேட்டாவை பார்க்க முடியவில்லை'
    : 'Full biodata access unavailable'
);

  await this.router.navigate([
    '/free-profile',
    this.selectedProfileId
  ]);

  return;
}

// Backend has authorized the full profile.
const data = res.profile;
console.log('TAMIL VALUE CHECK', {
  rasi: data.astrology?.rasi,
  rasiTamil: data.rasi_text_ta,
  nakshatra: data.astrology?.nakshatra,   
  nakshatraTamil: data.nakshatra_text_ta,
  lagnam: data.astrology?.lagnam,
  lagnamTamil: data.lagnam_text_ta,
  thisaiIruppu: data.astrology?.thisaiIruppu,
  thisaiIruppuTamil: data.thisai_iruppu_ta
});

this.unlocked = true;
this.contactUnlocked = res.contactUnlocked === true;


this.loadedProfileRow = data;
this.profile = this.mapRowToProfile(data);

// Get the existing English/Tamil values from the master database.
const thisaiValue = String(
  data.astrology?.thisaiIruppu || ''
).trim();

if (thisaiValue) {
  try {
    const result: any = await firstValueFrom(
      this.masterService.getThisaiIruppus()
    );

    const options = Array.isArray(result?.data)
      ? result.data
      : [];

    const savedId = data.astrology?.thisaiIruppuId;

    const selected = options.find((item: any) =>
      (
        savedId &&
        String(item._id) === String(savedId?._id || savedId)
      ) ||
      String(item.nameEn || '').trim().toLowerCase() ===
        thisaiValue.toLowerCase()
    );

    if (selected && this.profile) {
      this.profile.thisaiIruppu = {
        en: selected.nameEn || thisaiValue,
        ta: selected.nameTa || selected.nameEn || thisaiValue
      };
    }
  } catch (error) {
    console.warn('Thisai Iruppu master lookup failed', error);
  }
}

if (data._id) {
  await this.recordProfileView(String(data._id));
}

// await this.loadAstroMatch();
await this.checkInterest();
await this.checkShortlist();
    } catch (error: any) {

  if (
    error?.status === 403 &&
    (
      !error?.error?.code || error?.error?.code === 'NO_ACTIVE_PLAN' ||
      error?.error?.code === 'PROFILE_LIMIT_REACHED' ||
      error?.error?.code === 'PLAN_EXPIRED'
    )
  ) {

this.snackbar.warning(
  this.currentLang === 'ta'
    ? 'கூடுதல் பயோடேட்டா விவரங்களை பார்க்க உங்கள் மெம்பர்ஷிப் ஆக்டிவாக இருக்க வேண்டும். உங்கள் மெம்பர்ஷிப் பிளான் மற்றும் கிரெடிட்ஸை சரிபார்க்கவும். அடிப்படை பயோடேட்டா விவரங்களை இலவசமாக பார்க்கலாம்.'
    : 'Please check your membership status and available credits to access additional biodata details. Basic biodata details are available for free.',

  this.currentLang === 'ta'
    ? 'மெம்பர்ஷிப் பிளானை சரிபார்க்கவும்'
    : 'Check your membership'
);
   
    // Allow free shortlist preview only when no plan is active.
    if (error?.error?.code === 'NO_ACTIVE_PLAN') {
      try {
        const loaded = await this.loadFreeShortlistPreview();

        if (loaded) {
          // Check whether this profile was already shortlisted.
          try {
            await this.checkShortlist();
          } catch (checkError) {
            console.warn('Shortlist status check failed', checkError);
          }

          return;
        }
      } catch (previewError) {
        console.error('Free shortlist preview failed', previewError);
      }
    }

    // Keep the existing fallback for other cases.
    this.router.navigate(['/free-profile', this.selectedProfileId]);
    return;

  }

  this.snackbar.error(
  this.currentLang === 'ta'
    ? 'தற்போது இந்த வரனின் முழு பயோடேட்டா விவரங்களை பார்க்க முடியவில்லை. சிறிது நேரம் கழித்து மீண்டும் முயற்சி செய்யுங்கள். தொடர்ந்து இந்த பிரச்சனை இருந்தால் எங்கள் சப்போர்ட் டீமை தொடர்பு கொள்ளுங்கள்.'
    : 'Unable to load the full biodata details at the moment. Please try again after some time. If the issue continues, contact our support team.',

  this.currentLang === 'ta'
    ? 'பயோடேட்டாவை பார்க்க முடியவில்லை'
    : 'Unable to load biodata'
);
  // Preserve the chosen profile rather than sending the user to the old search page.
  this.router.navigate(this.selectedProfileId
    ? ['/free-profile', this.selectedProfileId]
    : ['/profiles']);
}finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  get fullLocation(): string {
    if (!this.profile) return '';

    return [
      this.getText(this.profile.city),
      this.getText(this.profile.state),
      this.getText(this.profile.country)
    ]
      .filter(Boolean)
      .join(', ');
  }

getText(value: unknown): string {
  const resolve = (input: unknown, depth = 0): string => {
    if (depth > 5 || input === null || input === undefined) {
      return '';
    }

    if (typeof input === 'string') {
      return input.trim();
    }

    if (typeof input === 'number') {
      return String(input);
    }

    if (typeof input !== 'object' || Array.isArray(input)) {
      return '';
    }

    const obj = input as Record<string, unknown>;

    const keys = this.currentLang === 'ta'
      ? ['ta', 'en']
      : ['en', 'ta'];

    for (const key of keys) {
      const result = resolve(obj[key], depth + 1);

      if (result) {
        return result;
      }
    }

    return '';
  };

  return resolve(value);
}
getCategoryText(value: string | LangText): string {
  return publicDisplayValue(this.getText(value), this.currentLang);
}
isPreviouslyMarried(value: string | LangText): boolean {
  return ['divorced', 'widowed'].includes(categoryKey(this.getText(value)));
}
yesNo(value: any): string {
  const isYes =
    value === true ||
    value === 'true' ||
    value === 'Yes' ||
    value === 'yes';

  return isYes
    ? (this.currentLang === 'ta' ? 'ஆம்' : 'Yes')
    : (this.currentLang === 'ta' ? 'இல்லை' : 'No');
}

isYes(value: any): boolean {
  return (
    value === true ||
    value === 'true' ||
    value === 'Yes' ||
    value === 'yes'
  );
}
  goBack(): void {
    this.router.navigate(['/profiles']);
  }

goToPlans(): void {
  if (!this.profile || !this.loadedProfileRow) return;

  this.router.navigate(['/plans'], { 
    queryParams: {
      from: 'profiles',
      profileId: this.selectedProfileId,
      profileCode: this.loadedProfileRow.profile_code,
      profileName: this.getText(this.profile.fullName)
    }
  });
}


goToLoginOrRegister(): void {
  const loggedInUser = this.getStoredLoggedInUser();

  if (!loggedInUser?.user_id) {
  this.snackbar.info(
  this.currentLang === 'ta'
    ? 'கூடுதல் பயோடேட்டா விவரங்களை பார்க்க உங்கள் அக்கவுண்ட்டில் லாகின் செய்யுங்கள். அக்கவுண்ட் இல்லையென்றால் புதிதாக ரெஜிஸ்டர் செய்யுங்கள்.'
    : 'To view additional biodata details, please log in to your account. If you do not have an account, please register first.',

  this.currentLang === 'ta'
    ? 'லாகின் அல்லது ரெஜிஸ்டர் செய்யுங்கள்'
    : 'Login or registration required'
);
    this.router.navigate(['/login'], {
      queryParams: {
        from: 'profile-view',
        profileId: this.selectedProfileId
      }
    });

    return;
  }

  this.goToPlans();
}



async sendInterest(): Promise<void> {
  if (!this.profile || !this.loadedProfileRow) return;

  const token = localStorage.getItem('matrimony_token');

 if (!token) {

  this.snackbar.info(
    this.currentLang === 'ta'
      ? 'இந்த வரனுக்கு இன்ட்ரஸ்ட் அனுப்ப முதலில் உங்கள் அக்கவுண்ட்டில் லாகின் செய்யுங்கள்.'
      : 'To send an interest request to this profile, please log in to your account first.',

    this.currentLang === 'ta'
      ? 'லாகின் செய்யுங்கள்'
      : 'Login required'
  );

  await this.router.navigate(['/login']);
  return;
}

if (this.alreadySent) {

  this.snackbar.info(
    this.currentLang === 'ta'
      ? 'இந்த வரனுக்கு ஏற்கனவே இன்ட்ரஸ்ட் அனுப்பியுள்ளீர்கள். மீண்டும் இன்ட்ரஸ்ட் அனுப்ப தேவையில்லை. நீங்கள் அனுப்பிய இன்ட்ரஸ்ட் பட்டியலில் அதன் தற்போதைய நிலையை பார்க்கலாம்.'
      : 'You have already sent an interest request to this profile. There is no need to send another request. You can check its current status in your sent interests list.',

    this.currentLang === 'ta'
      ? 'ஏற்கனவே இன்ட்ரஸ்ட் அனுப்பப்பட்டுள்ளது'
      : 'Interest already sent'
  );

  return;
}

  try {
    const result: any = await firstValueFrom(
      this.http.post(
        `${this.apiUrl}/interests`,
        {
          toProfileId: this.selectedProfileId
        },
        {
          headers: this.getMemberHeaders()
        }
      )
    );

    if (!result?.success) {
      throw new Error('Interest was not confirmed');
    }

    this.alreadySent = true;
    this.interestStatus = 'pending';

  this.snackbar.success(
  this.currentLang === 'ta'
    ? 'இந்த வரனுக்கு உங்கள் இன்ட்ரஸ்ட் வெற்றிகரமாக அனுப்பப்பட்டுள்ளது. உங்கள் அக்கவுண்ட்டிலிருந்து 1 இன்ட்ரஸ்ட் கிரெடிட் கழிக்கப்பட்டுள்ளது. அவர்களின் பதிலுக்காக காத்திருக்கவும்.'
    : 'Your interest request has been sent successfully. One interest credit has been deducted from your account. Please wait for their response.',

  this.currentLang === 'ta'
    ? 'இன்ட்ரஸ்ட் அனுப்பப்பட்டது!'
    : 'Interest sent successfully!'
);
    this.cdr.detectChanges();

  } catch (error: any) {
    const code = error?.error?.code;


   const messages: Record<string, [string, string, string, string]> = {

  ALREADY_SENT: [
    'You have already sent an interest request to this profile. Please check your sent interests list.',
    'இந்த வரனுக்கு ஏற்கனவே இன்ட்ரஸ்ட் அனுப்பியுள்ளீர்கள். நீங்கள் அனுப்பிய இன்ட்ரஸ்ட் பட்டியலை பார்க்கவும்.',
    'Interest already sent',
    'ஏற்கனவே இன்ட்ரஸ்ட் அனுப்பப்பட்டுள்ளது'
  ],

  NO_ACTIVE_PLAN: [
    'An active membership is required to send interest requests. Please purchase or renew your membership plan.',
    'இன்ட்ரஸ்ட் அனுப்ப உங்கள் மெம்பர்ஷிப் ஆக்டிவாக இருக்க வேண்டும். மெம்பர்ஷிப் பிளானை வாங்குங்கள் அல்லது புதுப்பிக்கவும்.',
    'Membership required',
    'மெம்பர்ஷிப் தேவை'
  ],

  INTEREST_LIMIT_REACHED: [
    'You have used all your available interest credits. Please check your membership plan or contact our support team.',
    'உங்கள் இன்ட்ரஸ்ட் கிரெடிட்ஸ் அனைத்தும் முடிந்துவிட்டது. உங்கள் மெம்பர்ஷிப் பிளானை சரிபார்க்கவும் அல்லது எங்கள் சப்போர்ட் டீமை தொடர்பு கொள்ளுங்கள்.',
    'Interest credits exhausted',
    'இன்ட்ரஸ்ட் கிரெடிட்ஸ் முடிந்துவிட்டது'
  ],

  PROFILE_NOT_APPROVED: [
    'Your biodata must be approved by the admin before you can send interest requests.',
    'இன்ட்ரஸ்ட் அனுப்ப முதலில் உங்கள் பயோடேட்டாவிற்கு அட்மின் அப்ரூவல் கிடைக்க வேண்டும்.',
    'Admin approval required',
    'அட்மின் அப்ரூவல் தேவை'
  ],

  GENDER_NOT_ELIGIBLE: [
    'You are not eligible to send an interest request to this profile. Please select another profile.',
    'இந்த வரனுக்கு இன்ட்ரஸ்ட் அனுப்ப முடியாது. வேறு வரனை தேர்வு செய்யுங்கள்.',
    'Interest not allowed',
    'இன்ட்ரஸ்ட் அனுப்ப முடியாது'
  ]

};

const pair = messages[code] || [
  'Unable to send your interest request at the moment. Please check your sent interests before trying again.',
  'தற்போது இன்ட்ரஸ்ட் அனுப்ப முடியவில்லை. மீண்டும் முயற்சி செய்வதற்கு முன் நீங்கள் அனுப்பிய இன்ட்ரஸ்ட் பட்டியலை சரிபார்க்கவும்.',
  'Unable to send interest',
  'இன்ட்ரஸ்ட் அனுப்ப முடியவில்லை'
];

if (code === 'ALREADY_SENT') {
  this.alreadySent = true;
}

this.snackbar.warning(
  this.currentLang === 'ta' ? pair[1] : pair[0],
  this.currentLang === 'ta' ? pair[3] : pair[2]
);

    this.cdr.detectChanges();
  }
}


async shortlistProfile(): Promise<void> {
  if (!this.profile || !this.loadedProfileRow) return;

  const loggedInUser = this.getStoredLoggedInUser();

  if (!loggedInUser?.user_id) {
    this.snackbar.info(
  this.currentLang === 'ta'
    ? 'இந்த வரனை உங்களுக்கு பிடித்த வரன்கள் பட்டியலில் சேர்க்க முதலில் உங்கள் அக்கவுண்ட்டில் லாகின் செய்யுங்கள்.'
    : 'To add this profile to your favourites, please log in to your account first.',

  this.currentLang === 'ta'
    ? 'லாகின் செய்யுங்கள்'
    : 'Login required'
);
    this.router.navigate(['/login']);
    return;
  }

  try {
    await firstValueFrom(
      this.http.post(`${this.apiUrl}/shortlists`, {
        userId: loggedInUser.user_id,
        profileId: this.loadedProfileRow._id
      })
    );

    this.alreadyShortlisted = true;
    this.snackbar.success(
  this.currentLang === 'ta'
    ? 'இந்த வரன் உங்களுக்கு பிடித்த வரன்கள் பட்டியலில் வெற்றிகரமாக சேர்க்கப்பட்டுள்ளது. எப்போது வேண்டுமானாலும் அந்த பட்டியலில் இந்த வரனை பார்க்கலாம்.'
    : 'This profile has been successfully added to your favourites. You can view it anytime from your shortlisted profiles.',

  this.currentLang === 'ta'
    ? 'பிடித்த வரன்களில் சேர்க்கப்பட்டது!'
    : 'Added to favourites!'
);
    this.cdr.detectChanges();
 
} catch (error: any) {
  this.snackbar.warning(

  this.currentLang === 'ta'
    ? 'இந்த வரன் பிடித்த வரன்கள் பட்டியலில் சேர்க்கப்பட்டுள்ளதா என்பதை சரிபார்க்கவும். சேர்க்கப்படவில்லை என்றால் மீண்டும் முயற்சி செய்யுங்கள்.'
    : 'Please check whether this profile is already in your favourites. If it is not listed, please try again.',

  this.currentLang === 'ta'
    ? 'பிடித்த வரன்கள் பட்டியலை சரிபார்க்கவும்'
    : 'Check your favourites'
);
    this.cdr.detectChanges();
  }
}


  async checkInterest(): Promise<void> {
  const token = localStorage.getItem('matrimony_token');

  if (!token || !this.selectedProfileId) {
    return;
  }

  try {
    const res: any = await firstValueFrom(
      this.http.get(
        `${this.apiUrl}/interests/check`,
        {
          headers: this.getMemberHeaders(),
          params: {
            toProfileId: this.selectedProfileId
          }
        }
      )
    );

    this.alreadySent = !!res?.exists;
    this.interestStatus = res?.status || '';

    this.cdr.detectChanges();

  } catch (error) {
    console.error('Check interest failed:', error);
  }
}


async checkShortlist() {
  const user = this.getStoredLoggedInUser();
  if (!user?.user_id || !this.loadedProfileRow?._id) return;

  const res: any = await firstValueFrom(
    this.http.get(`${this.apiUrl}/shortlists/check`, {
      params: {
        userId: user.user_id,
        profileId: this.loadedProfileRow._id
      }
    })
  );

  this.alreadyShortlisted = !!res?.exists;
  this.cdr.detectChanges();
}
async downloadProfile() {
  if (!this.unlocked) {
    this.snackbar.warning(
  this.currentLang === 'ta'
    ? 'இந்த பயோடேட்டாவை டவுன்லோட் செய்ய தேவையான அனுமதி தற்போது இல்லை.'
    : 'You do not currently have permission to download this biodata.',

  this.currentLang === 'ta'
    ? 'டவுன்லோட் செய்ய அனுமதி இல்லை'
    : 'Download access required'
);
    return;
  }

  const html2canvas = await import('html2canvas');
  const jsPDF = await import('jspdf');

  const element = document.querySelector('.profile-view-page') as HTMLElement;

  if (!element) {
    this.snackbar.error(
  this.currentLang === 'ta'
    ? 'இந்த வரனின் பயோடேட்டா விவரங்களை தற்போது பெற முடியவில்லை. பக்கத்தை ரெஃப்ரெஷ் செய்து மீண்டும் முயற்சி செய்யுங்கள்.'
    : 'Unable to retrieve this biodata at the moment. Please refresh the page and try again.',

  this.currentLang === 'ta'
    ? 'பயோடேட்டா கிடைக்கவில்லை'
    : 'Biodata not found'
);
    return;
  }

  element.classList.add('pdf-mode');
  this.showHoroscope = true;
this.cdr.detectChanges();

await new Promise(resolve => setTimeout(resolve, 300));

  const canvas = await html2canvas.default(element, {
    scale: 2,
    useCORS: true,
    scrollY: 0
  });

  element.classList.remove('pdf-mode');

  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF.default('p', 'mm', 'a4');

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  const imgWidth = pageWidth - 20;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;

  let heightLeft = imgHeight;
  let position = 10;

  pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);

  heightLeft -= pageHeight;

  while (heightLeft > 0) {
    position = heightLeft - imgHeight + 10;
    pdf.addPage();
    pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;
  }

  // Watermark on every page
// Watermark on every page
const totalPages = pdf.getNumberOfPages();

for (let i = 1; i <= totalPages; i++) {
  pdf.setPage(i);

  // Watermark
  pdf.setFontSize(34);
  pdf.setTextColor(220, 220, 220);

  pdf.text('ASTRO ALLIANCE', 105, 150, {
    align: 'center',
    angle: 35
  });

  // Footer Details
//   pdf.setFontSize(9);
//   pdf.setTextColor(90, 90, 90);

//   pdf.text('Astro Alliance', 105, pageHeight - 18, {
//     align: 'center'
//   });

//   pdf.text(
//     'Email: support@astroalliance.in | Contact: +91 9876543210',
//     105,
//     pageHeight - 13,
//     {
//       align: 'center'
//     }
//   );

// pdf.text(
//   'Website: www.astroalliance.in',
//   105,
//   pageHeight - 8,
//   {
//     align: 'center'
//   }
// );
}

const fileName =
  `${this.getText(this.profile?.fullName || 'profile')}-Astro-Alliance.pdf`;

pdf.save(fileName.replace(/[^\w\-]+/g, '_'));

this.snackbar.success(
  this.currentLang === 'ta'
    ? 'பயோடேட்டா வெற்றிகரமாக டவுன்லோட் செய்யப்பட்டுள்ளது. உங்கள் டவுன்லோட்ஸ் ஃபோல்டரில் PDF ஃபைலை பார்க்கலாம்.'
    : 'The biodata has been downloaded successfully. You can find the PDF file in your downloads folder.',

  this.currentLang === 'ta'
    ? 'பயோடேட்டா டவுன்லோட் செய்யப்பட்டது!'
    : 'Biodata downloaded successfully!'
);
}



onProfileImageLoad(event: Event): void {
  const img = event.target as HTMLImageElement;

  // Actual container in your existing HTML
  const frame = img.closest(
    '.profile-image-card'
  ) as HTMLElement | null;

  if (!frame) return;

  const width = img.naturalWidth;
  const height = img.naturalHeight;

  if (!width || !height) return;

  frame.classList.remove(
    'photo-portrait',
    'photo-landscape',
    'photo-square'
  );

  const ratio = width / height;

  if (ratio > 1.15) {
    frame.classList.add('photo-landscape');
  } else if (ratio < 0.85) {
    frame.classList.add('photo-portrait');
  } else {
    frame.classList.add('photo-square');
  }
}

}
