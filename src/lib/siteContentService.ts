import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  CONTACT_EMAIL,
  CONTACT_PHONE,
  FREE_SHIPPING_THRESHOLD,
  SHOP_LOCATION,
  formatKsh,
} from '../data/products';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type { ProcessedProductImage } from './imageUpload';

export interface SiteContent {
  announcementText: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  catalogTitle: string;
  catalogSubtitle: string;
  feature1Title: string;
  feature1Body: string;
  feature2Title: string;
  feature2Body: string;
  feature3Title: string;
  feature3Body: string;
  quote1Text: string;
  quote1Author: string;
  quote1Location: string;
  quote2Text: string;
  quote2Author: string;
  quote2Location: string;
  newsletterTitle: string;
  newsletterSubtitle: string;
  footerTagline: string;
  shopHours: string;
  contactPhone: string;
  contactEmail: string;
  shopLocation: string;
  hasCustomHeroImage: boolean;
  heroImageDataUrl?: string;
}

export const DEFAULT_SITE_CONTENT: SiteContent = {
  announcementText: `Free Nairobi delivery on orders over ${formatKsh(FREE_SHIPPING_THRESHOLD)} · Pay via M-Pesa or card`,
  heroEyebrow: 'Authentic Kicks · Styled for Every Step',
  heroTitle: 'Fresh pairs you’ll actually want to wear every day.',
  heroSubtitle:
    'Whether you’re clocking morning runs, hitting the court, or stepping out on the weekend, HavenFits254 stocks clean blush and everyday sneakers in real local sizes.',
  heroPrimaryCta: 'Browse Pairs',
  heroSecondaryCta: 'How Delivery Works',
  catalogTitle: 'In Stock Now',
  catalogSubtitle:
    'Tap any pair to check fit notes and materials, or pick your US size right here.',
  feature1Title: 'Personal Nairobi Riders',
  feature1Body: `Order before 2 PM and our rider brings your box the same afternoon across Nairobi. Orders over ${formatKsh(
    FREE_SHIPPING_THRESHOLD
  )} ship free; upcountry parcels leave first thing next morning.`,
  feature2Title: 'Easy 14-Day Size Swaps',
  feature2Body:
    'Picked the wrong size? Give us a call within 14 days and we’ll swap any unworn pair in its box — no awkward questions or extra fees.',
  feature3Title: 'Honest Fit Advice & M-Pesa',
  feature3Body:
    'Not sure between two sizes? Reach us directly before you pay, and check out easily with M-Pesa or card right inside your bag.',
  quote1Text:
    '“Picked up the Court Classic Rose for daily CBD commutes. The leather broke in on day one, and the rider from Ronald Ngala reached me in under two hours.”',
  quote1Author: 'Brian Kamau',
  quote1Location: 'Kilimani, Nairobi',
  quote2Text:
    '“I needed to swap my Aero Runner from US 8 to US 9 and the HavenFits254 team sent a rider the very next morning without any hassle.”',
  quote2Author: 'Faith Njeri',
  quote2Location: 'Karen, Nairobi',
  newsletterTitle: 'Want a heads-up when new sizes land?',
  newsletterSubtitle:
    'Drop your email and we’ll send a quick note whenever fresh pairs arrive at the shop. No spam, ever.',
  footerTagline:
    'Run by sneaker lovers on Ronald Ngala Street, Nairobi. Clean pairs, honest sizing, and quick local delivery.',
  shopHours: 'Mon–Sat 9 AM – 7 PM',
  contactPhone: CONTACT_PHONE,
  contactEmail: CONTACT_EMAIL,
  shopLocation: SHOP_LOCATION,
  hasCustomHeroImage: false,
};

function sanitizeString(value: unknown, fallback: string, min: number, max: number): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  const chosen = raw.length >= min ? raw : fallback;
  return chosen.slice(0, max);
}

function buildValidatedPayload(
  content: SiteContent,
  hasCustomHeroImage: boolean,
  uid: string
) {
  return {
    id: 'storefront',
    announcementText: sanitizeString(content.announcementText, DEFAULT_SITE_CONTENT.announcementText, 2, 180),
    heroEyebrow: sanitizeString(content.heroEyebrow, DEFAULT_SITE_CONTENT.heroEyebrow, 2, 100),
    heroTitle: sanitizeString(content.heroTitle, DEFAULT_SITE_CONTENT.heroTitle, 4, 160),
    heroSubtitle: sanitizeString(content.heroSubtitle, DEFAULT_SITE_CONTENT.heroSubtitle, 10, 400),
    heroPrimaryCta: sanitizeString(content.heroPrimaryCta, DEFAULT_SITE_CONTENT.heroPrimaryCta, 2, 48),
    heroSecondaryCta: sanitizeString(content.heroSecondaryCta, DEFAULT_SITE_CONTENT.heroSecondaryCta, 2, 48),
    catalogTitle: sanitizeString(content.catalogTitle, DEFAULT_SITE_CONTENT.catalogTitle, 2, 80),
    catalogSubtitle: sanitizeString(content.catalogSubtitle, DEFAULT_SITE_CONTENT.catalogSubtitle, 4, 220),
    feature1Title: sanitizeString(content.feature1Title, DEFAULT_SITE_CONTENT.feature1Title, 2, 80),
    feature1Body: sanitizeString(content.feature1Body, DEFAULT_SITE_CONTENT.feature1Body, 5, 320),
    feature2Title: sanitizeString(content.feature2Title, DEFAULT_SITE_CONTENT.feature2Title, 2, 80),
    feature2Body: sanitizeString(content.feature2Body, DEFAULT_SITE_CONTENT.feature2Body, 5, 320),
    feature3Title: sanitizeString(content.feature3Title, DEFAULT_SITE_CONTENT.feature3Title, 2, 80),
    feature3Body: sanitizeString(content.feature3Body, DEFAULT_SITE_CONTENT.feature3Body, 5, 320),
    quote1Text: sanitizeString(content.quote1Text, DEFAULT_SITE_CONTENT.quote1Text, 5, 320),
    quote1Author: sanitizeString(content.quote1Author, DEFAULT_SITE_CONTENT.quote1Author, 2, 80),
    quote1Location: sanitizeString(content.quote1Location, DEFAULT_SITE_CONTENT.quote1Location, 2, 80),
    quote2Text: sanitizeString(content.quote2Text, DEFAULT_SITE_CONTENT.quote2Text, 5, 320),
    quote2Author: sanitizeString(content.quote2Author, DEFAULT_SITE_CONTENT.quote2Author, 2, 80),
    quote2Location: sanitizeString(content.quote2Location, DEFAULT_SITE_CONTENT.quote2Location, 2, 80),
    newsletterTitle: sanitizeString(content.newsletterTitle, DEFAULT_SITE_CONTENT.newsletterTitle, 4, 140),
    newsletterSubtitle: sanitizeString(content.newsletterSubtitle, DEFAULT_SITE_CONTENT.newsletterSubtitle, 5, 280),
    footerTagline: sanitizeString(content.footerTagline, DEFAULT_SITE_CONTENT.footerTagline, 5, 240),
    shopHours: sanitizeString(content.shopHours, DEFAULT_SITE_CONTENT.shopHours, 2, 80),
    contactPhone: sanitizeString(content.contactPhone, DEFAULT_SITE_CONTENT.contactPhone, 4, 40),
    contactEmail: sanitizeString(content.contactEmail, DEFAULT_SITE_CONTENT.contactEmail, 5, 120),
    shopLocation: sanitizeString(content.shopLocation, DEFAULT_SITE_CONTENT.shopLocation, 3, 140),
    hasCustomHeroImage,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };
}

export async function fetchSiteContent(): Promise<SiteContent> {
  const path = 'siteContent/storefront';
  try {
    const snap = await getDoc(doc(db, 'siteContent', 'storefront'));
    if (!snap.exists()) {
      return DEFAULT_SITE_CONTENT;
    }
    const d = snap.data();
    let heroImageDataUrl: string | undefined;

    if (d.hasCustomHeroImage === true) {
      try {
        const mediaSnap = await getDoc(doc(db, 'siteMedia', 'hero'));
        const candidate = mediaSnap.exists() ? mediaSnap.data()?.dataUrl : undefined;
        if (typeof candidate === 'string' && candidate.startsWith('data:image/')) {
          heroImageDataUrl = candidate;
        }
      } catch {
        heroImageDataUrl = undefined;
      }
    }

    return {
      announcementText: String(d.announcementText ?? DEFAULT_SITE_CONTENT.announcementText),
      heroEyebrow:
        d.heroEyebrow && d.heroEyebrow !== 'Ronald Ngala Street, Nairobi · Fresh Pairs In'
          ? String(d.heroEyebrow)
          : DEFAULT_SITE_CONTENT.heroEyebrow,
      heroTitle: String(d.heroTitle ?? DEFAULT_SITE_CONTENT.heroTitle),
      heroSubtitle: String(d.heroSubtitle ?? DEFAULT_SITE_CONTENT.heroSubtitle),
      heroPrimaryCta: String(d.heroPrimaryCta ?? DEFAULT_SITE_CONTENT.heroPrimaryCta),
      heroSecondaryCta: String(d.heroSecondaryCta ?? DEFAULT_SITE_CONTENT.heroSecondaryCta),
      catalogTitle: String(d.catalogTitle ?? DEFAULT_SITE_CONTENT.catalogTitle),
      catalogSubtitle: String(d.catalogSubtitle ?? DEFAULT_SITE_CONTENT.catalogSubtitle),
      feature1Title: String(d.feature1Title ?? DEFAULT_SITE_CONTENT.feature1Title),
      feature1Body: String(d.feature1Body ?? DEFAULT_SITE_CONTENT.feature1Body),
      feature2Title: String(d.feature2Title ?? DEFAULT_SITE_CONTENT.feature2Title),
      feature2Body: String(d.feature2Body ?? DEFAULT_SITE_CONTENT.feature2Body),
      feature3Title: String(d.feature3Title ?? DEFAULT_SITE_CONTENT.feature3Title),
      feature3Body: String(d.feature3Body ?? DEFAULT_SITE_CONTENT.feature3Body),
      quote1Text: String(d.quote1Text ?? DEFAULT_SITE_CONTENT.quote1Text),
      quote1Author: String(d.quote1Author ?? DEFAULT_SITE_CONTENT.quote1Author),
      quote1Location: String(d.quote1Location ?? DEFAULT_SITE_CONTENT.quote1Location),
      quote2Text: String(d.quote2Text ?? DEFAULT_SITE_CONTENT.quote2Text),
      quote2Author: String(d.quote2Author ?? DEFAULT_SITE_CONTENT.quote2Author),
      quote2Location: String(d.quote2Location ?? DEFAULT_SITE_CONTENT.quote2Location),
      newsletterTitle: String(d.newsletterTitle ?? DEFAULT_SITE_CONTENT.newsletterTitle),
      newsletterSubtitle: String(d.newsletterSubtitle ?? DEFAULT_SITE_CONTENT.newsletterSubtitle),
      footerTagline: String(d.footerTagline ?? DEFAULT_SITE_CONTENT.footerTagline),
      shopHours: String(d.shopHours ?? DEFAULT_SITE_CONTENT.shopHours),
      contactPhone: String(d.contactPhone ?? DEFAULT_SITE_CONTENT.contactPhone),
      contactEmail: String(d.contactEmail ?? DEFAULT_SITE_CONTENT.contactEmail),
      shopLocation: String(d.shopLocation ?? DEFAULT_SITE_CONTENT.shopLocation),
      hasCustomHeroImage: Boolean(d.hasCustomHeroImage && heroImageDataUrl),
      heroImageDataUrl,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSiteContent(
  content: SiteContent,
  uploadedHeroImage: ProcessedProductImage | null,
  removeCustomHeroImage: boolean
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('You must be signed in as an admin to edit page content.');
  }

  const contentRef = doc(db, 'siteContent', 'storefront');
  const heroMediaRef = doc(db, 'siteMedia', 'hero');

  const [existingContentSnap, existingMediaSnap] = await Promise.all([
    getDoc(contentRef).catch(() => null),
    getDoc(heroMediaRef).catch(() => null),
  ]);

  const willHaveCustomHero =
    Boolean(uploadedHeroImage) ||
    (!removeCustomHeroImage && Boolean(content.hasCustomHeroImage && existingMediaSnap?.exists()));

  const payload = buildValidatedPayload(content, willHaveCustomHero, uid);
  const batch = writeBatch(db);

  if (existingContentSnap?.exists()) {
    const { id: _ignoreId, ...updateFields } = payload;
    batch.update(contentRef, updateFields);
  } else {
    batch.set(contentRef, {
      ...payload,
      createdAt: serverTimestamp(),
    });
  }

  if (uploadedHeroImage) {
    const mediaFields = {
      id: 'hero',
      dataUrl: uploadedHeroImage.dataUrl,
      mimeType: uploadedHeroImage.mimeType,
      width: uploadedHeroImage.width,
      height: uploadedHeroImage.height,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    };
    if (existingMediaSnap?.exists()) {
      const { id: _ignoreId, ...updateMedia } = mediaFields;
      batch.update(heroMediaRef, updateMedia);
    } else {
      batch.set(heroMediaRef, {
        ...mediaFields,
        createdAt: serverTimestamp(),
      });
    }
  } else if (removeCustomHeroImage && existingMediaSnap?.exists()) {
    batch.delete(heroMediaRef);
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'siteContent/storefront');
  }
}

export async function resetSiteContent(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('You must be signed in as an admin to reset page content.');
  }

  const contentRef = doc(db, 'siteContent', 'storefront');
  const heroMediaRef = doc(db, 'siteMedia', 'hero');

  const [existingContentSnap, existingMediaSnap] = await Promise.all([
    getDoc(contentRef).catch(() => null),
    getDoc(heroMediaRef).catch(() => null),
  ]);

  const batch = writeBatch(db);
  if (existingContentSnap?.exists()) {
    batch.delete(contentRef);
  }
  if (existingMediaSnap?.exists()) {
    batch.delete(heroMediaRef);
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'siteContent/storefront');
  }
}

export function buildTelHref(phoneText: string): string {
  const digits = phoneText.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits;
  if (digits.startsWith('0') && digits.length >= 9) {
    return `+254${digits.slice(1)}`;
  }
  return digits || '+254711419729';
}

export function buildWhatsAppHref(phoneText: string, message?: string): string {
  const normalized = buildTelHref(phoneText).replace(/\+/g, '');
  const text =
    message ?? 'Hi HavenFits254! I would love some help picking a pair of sneakers.';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}
