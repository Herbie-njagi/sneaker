import heroSneakerImg from '../assets/images/hero_havenfits_sneaker_1796726552808.jpg';
import aeroBlushImg from '../assets/images/sneaker_aero_blush_1796726553105.jpg';
import courtRoseImg from '../assets/images/sneaker_court_rose_1796726553098.jpg';
import pulseBerryImg from '../assets/images/sneaker_pulse_berry_1796726553119.jpg';
import nimbusPetalImg from '../assets/images/sneaker_nimbus_petal_1796726553441.jpg';
import ridgeMauveImg from '../assets/images/sneaker_ridge_mauve_1796726554810.jpg';

export type Category = 'All' | 'Running' | 'Basketball' | 'Trail' | 'Lifestyle';
export type ProductCategory = Exclude<Category, 'All'>;

export type ImagePreset =
  | 'aero-blush'
  | 'court-rose'
  | 'pulse-berry'
  | 'nimbus-petal'
  | 'ridge-mauve'
  | 'custom-svg'
  | 'custom-upload'
  | 'custom-url';

export interface SvgPalette {
  upper: string;
  accent: string;
  sole: string;
  lace: string;
}

export interface SneakerProduct {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  isNew: boolean;
  active?: boolean;
  sortOrder?: number;
  colorway: string;
  description: string;
  materials: string;
  fitNote: string;
  image?: string;
  imagePreset?: ImagePreset;
  imageUrl?: string;
  imageDataUrl?: string;
  svgPalette?: SvgPalette;
}

export const HERO_IMAGE = heroSneakerImg;

export const STUDIO_IMAGE_PRESETS: {
  id: Exclude<ImagePreset, 'custom-svg' | 'custom-upload' | 'custom-url'>;
  label: string;
  src: string;
}[] = [
  { id: 'aero-blush', label: 'Aero Blush', src: aeroBlushImg },
  { id: 'court-rose', label: 'Court Rose', src: courtRoseImg },
  { id: 'pulse-berry', label: 'Pulse Berry', src: pulseBerryImg },
  { id: 'nimbus-petal', label: 'Nimbus Petal', src: nimbusPetalImg },
  { id: 'ridge-mauve', label: 'Ridge Mauve', src: ridgeMauveImg },
];

export function resolveProductImage(product: SneakerProduct): string | undefined {
  if (product.imagePreset === 'custom-upload') {
    return product.imageDataUrl && product.imageDataUrl.startsWith('data:image/')
      ? product.imageDataUrl
      : undefined;
  }
  if (product.imagePreset === 'custom-url') {
    return product.imageUrl && product.imageUrl.startsWith('https://')
      ? product.imageUrl
      : undefined;
  }
  if (product.imagePreset === 'custom-svg') {
    return undefined;
  }
  if (product.imagePreset) {
    const found = STUDIO_IMAGE_PRESETS.find((p) => p.id === product.imagePreset);
    if (found) return found.src;
  }
  return product.image;
}

export const CATEGORIES: Category[] = ['All', 'Running', 'Basketball', 'Trail', 'Lifestyle'];

export const SIZES: { us: number; eu: number; cm: string }[] = [
  { us: 7, eu: 40, cm: '25.0' },
  { us: 8, eu: 41, cm: '26.0' },
  { us: 9, eu: 42, cm: '27.0' },
  { us: 10, eu: 43, cm: '28.0' },
  { us: 11, eu: 44, cm: '29.0' },
];

export const FREE_SHIPPING_THRESHOLD = 10000;
export const STANDARD_DELIVERY_FEE = 350;

export function formatKsh(amount: number): string {
  return `KSh ${amount.toLocaleString('en-KE')}`;
}

export const PRODUCTS: SneakerProduct[] = [];

export const CONTACT_PHONE = '0711 419729';
export const CONTACT_PHONE_TEL = '+254711419729';
export const CONTACT_EMAIL = 'ruthmargaret371@gmail.com';
export const SHOP_LOCATION = 'Ronald Ngala Street, Nairobi, Kenya';

export function getWhatsAppUrl(message?: string): string {
  const text =
    message ?? 'Hi HavenFits254! I would love some help picking a pair of sneakers.';
  return `https://wa.me/254711419729?text=${encodeURIComponent(text)}`;
}
