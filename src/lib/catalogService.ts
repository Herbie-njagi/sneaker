import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import {
  type ImagePreset,
  type ProductCategory,
  type SneakerProduct,
  type SvgPalette,
} from '../data/products';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type { ProcessedProductImage } from './imageUpload';

export interface ProductInput {
  id?: string;
  name: string;
  category: ProductCategory;
  price: number;
  isNew: boolean;
  active: boolean;
  colorway: string;
  description: string;
  materials: string;
  fitNote: string;
  imagePreset: ImagePreset;
  imageUrl?: string;
  uploadedImage?: ProcessedProductImage | null;
  svgPalette?: SvgPalette;
  sortOrder?: number;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function slugifyProductId(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 6);
  const candidate = base.length >= 2 ? `${base}-${suffix}` : `sneaker-${suffix}`;
  return VALID_ID_REGEX.test(candidate) ? candidate : `sneaker-${Date.now()}`;
}

function mapDocToProduct(id: string, data: DocumentData): SneakerProduct {
  return {
    id,
    name: String(data.name ?? ''),
    category: (data.category as ProductCategory) ?? 'Lifestyle',
    price: Number(data.price ?? 0),
    isNew: Boolean(data.isNew),
    active: data.active !== false,
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 100,
    colorway: String(data.colorway ?? ''),
    description: String(data.description ?? ''),
    materials: String(data.materials ?? ''),
    fitNote: String(data.fitNote ?? ''),
    imagePreset: (data.imagePreset as ImagePreset) ?? 'aero-blush',
    imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
    svgPalette: data.svgPalette as SvgPalette | undefined,
  };
}

async function attachUploadedImages(
  items: SneakerProduct[],
  onlyActive: boolean
): Promise<SneakerProduct[]> {
  if (!items.some((item) => item.imagePreset === 'custom-upload')) {
    return items;
  }

  const imagePath = 'productImages';
  try {
    const q = onlyActive
      ? query(collection(db, imagePath), where('active', '==', true), limit(50))
      : query(collection(db, imagePath), limit(50));
    const snap = await getDocs(q);
    const byId = new Map<string, string>();
    snap.docs.forEach((d) => {
      const dataUrl = d.data()?.dataUrl;
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
        byId.set(d.id, dataUrl);
      }
    });

    return items.map((item) =>
      item.imagePreset === 'custom-upload'
        ? { ...item, imageDataUrl: byId.get(item.id) }
        : item
    );
  } catch {
    return items;
  }
}

export async function fetchStorefrontProducts(): Promise<SneakerProduct[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(50));
    const snapshot = await getDocs(q);
    const products = snapshot.docs
      .map((d) => mapDocToProduct(d.id, d.data()))
      .sort((a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100));
    return await attachUploadedImages(products, true);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllProductsForAdmin(): Promise<SneakerProduct[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), limit(50));
    const snapshot = await getDocs(q);
    const products = snapshot.docs
      .map((d) => mapDocToProduct(d.id, d.data()))
      .sort((a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100));
    return await attachUploadedImages(products, false);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function sanitizePayload(input: ProductInput, uid: string, productId: string) {
  const cleanPrice = Math.min(500000, Math.max(500, Math.round(Number(input.price) || 0)));
  const cleanName = input.name.trim().slice(0, 80);
  const cleanColorway = input.colorway.trim().slice(0, 80);
  const cleanDescription = input.description.trim().slice(0, 400);
  const cleanMaterials = input.materials.trim().slice(0, 160);
  const cleanFitNote = input.fitNote.trim().slice(0, 160);
  const cleanSortOrder = Math.min(10000, Math.max(0, Math.round(input.sortOrder ?? 10)));

  const payload: Record<string, unknown> = {
    id: productId,
    name: cleanName,
    category: input.category,
    price: cleanPrice,
    isNew: Boolean(input.isNew),
    active: Boolean(input.active),
    colorway: cleanColorway,
    description: cleanDescription,
    materials: cleanMaterials,
    fitNote: cleanFitNote,
    imagePreset: input.imagePreset,
    sortOrder: cleanSortOrder,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  if (input.imagePreset === 'custom-url' && input.imageUrl?.trim().startsWith('https://')) {
    payload.imageUrl = input.imageUrl.trim().slice(0, 500);
  }

  if (input.imagePreset === 'custom-svg' && input.svgPalette) {
    payload.svgPalette = {
      upper: input.svgPalette.upper.slice(0, 16),
      accent: input.svgPalette.accent.slice(0, 16),
      sole: input.svgPalette.sole.slice(0, 16),
      lace: input.svgPalette.lace.slice(0, 16),
    };
  }

  return payload;
}

export async function saveProduct(
  input: ProductInput,
  isExisting: boolean
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('You must be signed in as an admin to save items.');
  }

  const productId =
    isExisting && input.id && VALID_ID_REGEX.test(input.id)
      ? input.id
      : slugifyProductId(input.name);
  const path = `products/${productId}`;
  const payload = sanitizePayload(input, uid, productId);

  const productRef = doc(db, 'products', productId);
  const imageRef = doc(db, 'productImages', productId);
  const batch = writeBatch(db);

  if (isExisting) {
    const { id: _ignoreId, ...updateFields } = payload;
    batch.update(productRef, updateFields);
  } else {
    batch.set(productRef, {
      ...payload,
      createdAt: serverTimestamp(),
    });
  }

  let existingImageSnap = null;
  if (isExisting) {
    try {
      existingImageSnap = await getDoc(imageRef);
    } catch {
      existingImageSnap = null;
    }
  }

  if (input.imagePreset === 'custom-upload') {
    if (input.uploadedImage) {
      const imageFields = {
        id: productId,
        dataUrl: input.uploadedImage.dataUrl,
        mimeType: input.uploadedImage.mimeType,
        width: input.uploadedImage.width,
        height: input.uploadedImage.height,
        active: Boolean(input.active),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      };
      if (existingImageSnap?.exists()) {
        const { id: _ignoreId, ...updateImageFields } = imageFields;
        batch.update(imageRef, updateImageFields);
      } else {
        batch.set(imageRef, {
          ...imageFields,
          createdAt: serverTimestamp(),
        });
      }
    } else if (existingImageSnap?.exists()) {
      batch.update(imageRef, {
        active: Boolean(input.active),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    }
  } else if (existingImageSnap?.exists()) {
    batch.delete(imageRef);
  }

  try {
    await batch.commit();
    return productId;
  } catch (error) {
    handleFirestoreError(
      error,
      isExisting ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'products', productId));
    batch.delete(doc(db, 'productImages', productId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllProducts(productIds: string[]): Promise<void> {
  if (productIds.length === 0) return;
  const path = 'products';
  try {
    for (let i = 0; i < productIds.length; i += 200) {
      const chunk = productIds.slice(i, i + 200);
      const batch = writeBatch(db);
      for (const id of chunk) {
        batch.delete(doc(db, 'products', id));
        batch.delete(doc(db, 'productImages', id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
