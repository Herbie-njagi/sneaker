import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  ClipboardList,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  ImagePlus,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  HERO_IMAGE,
  SHOP_LOCATION,
  STUDIO_IMAGE_PRESETS,
  formatKsh,
  type ImagePreset,
  type ProductCategory,
  type SneakerProduct,
  type SvgPalette,
} from '../data/products';
import {
  clearAllProducts,
  deleteProduct,
  fetchAllProductsForAdmin,
  saveProduct,
  type ProductInput,
} from '../lib/catalogService';
import { auth, googleProvider } from '../lib/firebase';
import { processProductImageFile, type ProcessedProductImage } from '../lib/imageUpload';
import {
  DEFAULT_SITE_CONTENT,
  buildTelHref,
  buildWhatsAppHref,
  resetSiteContent,
  saveSiteContent,
  type SiteContent,
} from '../lib/siteContentService';
import {
  ORDER_STATUS_LABELS,
  deleteOrder,
  fetchOrdersForAdmin,
  updateOrderStatus,
  type OrderRecord,
  type OrderStatus,
} from '../lib/orderService';
import { FlyerModal } from './FlyerModal';
import { SneakerVisual } from './SneakerVisual';

interface AdminDrawerProps {
  open: boolean;
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  siteContent: SiteContent;
  onClose: () => void;
  onCatalogUpdated: () => Promise<void>;
  onSiteContentUpdated: () => Promise<void>;
}

const DEFAULT_SVG_PALETTE: SvgPalette = {
  upper: '#FDF2F6',
  accent: '#DB2777',
  sole: '#1E1318',
  lace: '#9D174D',
};

const CATEGORIES: ProductCategory[] = ['Running', 'Basketball', 'Trail', 'Lifestyle'];

type AdminTab = 'catalog' | 'orders' | 'page';

const STATUS_BADGE_CLASS: Record<OrderStatus, string> = {
  new: 'bg-[#FCEEF3] text-[#9D174D] border-[#F0D5DF]',
  confirmed: 'bg-sky-50 text-sky-800 border-sky-200',
  out_for_delivery: 'bg-amber-50 text-amber-800 border-amber-200',
  delivered: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  cancelled: 'bg-stone-100 text-stone-600 border-stone-200',
};

export function AdminDrawer({
  open,
  authReady,
  user,
  isAdmin,
  siteContent,
  onClose,
  onCatalogUpdated,
  onSiteContentUpdated,
}: AdminDrawerProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('catalog');
  const [adminProducts, setAdminProducts] = useState<SneakerProduct[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [adminOrders, setAdminOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [clearingAll, setClearingAll] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const [editingProduct, setEditingProduct] = useState<SneakerProduct | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [flyerProduct, setFlyerProduct] = useState<SneakerProduct | null>(null);
  const [flyerAutoCreated, setFlyerAutoCreated] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Running');
  const [price, setPrice] = useState('8500');
  const [colorway, setColorway] = useState('');
  const [description, setDescription] = useState('');
  const [materials, setMaterials] = useState('');
  const [fitNote, setFitNote] = useState('');
  const [isNew, setIsNew] = useState(true);
  const [active, setActive] = useState(true);
  const [sortOrder, setSortOrder] = useState('10');
  const [imagePreset, setImagePreset] = useState<ImagePreset>('aero-blush');
  const [uploadedImage, setUploadedImage] = useState<ProcessedProductImage | null>(null);
  const [existingImageDataUrl, setExistingImageDataUrl] = useState<string | undefined>(undefined);
  const [processingImage, setProcessingImage] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [svgPalette, setSvgPalette] = useState<SvgPalette>(DEFAULT_SVG_PALETTE);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [pageForm, setPageForm] = useState<SiteContent>(siteContent);
  const [uploadedHeroImage, setUploadedHeroImage] = useState<ProcessedProductImage | null>(null);
  const [removeCustomHeroImage, setRemoveCustomHeroImage] = useState(false);
  const [processingHeroImage, setProcessingHeroImage] = useState(false);
  const [savingPage, setSavingPage] = useState(false);
  const [confirmResetPage, setConfirmResetPage] = useState(false);
  const heroFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !flyerProduct) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, flyerProduct, onClose]);

  const loadAdminList = async () => {
    if (!authReady || !user || !isAdmin) return;
    setLoadingList(true);
    setErrorMessage('');
    try {
      const items = await fetchAllProductsForAdmin();
      setAdminProducts(items);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? 'Unable to load store catalog.' : 'Unable to load store catalog.'
      );
    } finally {
      setLoadingList(false);
    }
  };

  const loadAdminOrders = async () => {
    if (!authReady || !user || !isAdmin) return;
    setLoadingOrders(true);
    try {
      const list = await fetchOrdersForAdmin();
      setAdminOrders(list);
    } catch {
      setErrorMessage('Unable to load customer orders.');
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    if (open && authReady && user && isAdmin) {
      void loadAdminList();
      void loadAdminOrders();
    }
  }, [open, authReady, user, isAdmin]);

  useEffect(() => {
    if (open) {
      setPageForm(siteContent);
      setUploadedHeroImage(null);
      setRemoveCustomHeroImage(false);
      setConfirmResetPage(false);
    }
  }, [open, siteContent]);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Sign-in was cancelled or failed. Try again.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError('');
    setStatusMessage('');
    setFormOpen(false);
    await signOut(auth);
  };

  const openCreateForm = () => {
    setEditingProduct(null);
    setName('');
    setCategory('Running');
    setPrice('8500');
    setColorway('Soft Blush / Cream');
    setDescription('');
    setMaterials('Breathable mesh, cushioned foam midsole');
    setFitNote('True to size.');
    setIsNew(true);
    setActive(true);
    setSortOrder(String((adminProducts.length + 1) * 10));
    setImagePreset('aero-blush');
    setUploadedImage(null);
    setExistingImageDataUrl(undefined);
    setSvgPalette(DEFAULT_SVG_PALETTE);
    setErrorMessage('');
    setFormOpen(true);
  };

  const openEditForm = (item: SneakerProduct) => {
    setEditingProduct(item);
    setName(item.name);
    setCategory(item.category);
    setPrice(String(item.price));
    setColorway(item.colorway);
    setDescription(item.description);
    setMaterials(item.materials);
    setFitNote(item.fitNote);
    setIsNew(item.isNew);
    setActive(item.active !== false);
    setSortOrder(String(item.sortOrder ?? 10));
    setImagePreset(item.imagePreset === 'custom-url' ? 'aero-blush' : (item.imagePreset ?? 'aero-blush'));
    setUploadedImage(null);
    setExistingImageDataUrl(item.imageDataUrl);
    setSvgPalette(item.svgPalette ?? DEFAULT_SVG_PALETTE);
    setErrorMessage('');
    setFormOpen(true);
  };

  const handleImageFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMessage('');
    setProcessingImage(true);
    try {
      const processed = await processProductImageFile(file);
      setUploadedImage(processed);
      setImagePreset('custom-upload');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to process this image.');
    } finally {
      setProcessingImage(false);
    }
  };

  const handleFileInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    await handleImageFile(file);
    e.target.value = '';
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    await handleImageFile(file);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');

    const numericPrice = Math.round(Number(price));
    if (!Number.isFinite(numericPrice) || numericPrice < 500 || numericPrice > 500000) {
      setErrorMessage('Price must be between KSh 500 and KSh 500,000.');
      return;
    }

    if (imagePreset === 'custom-upload' && !uploadedImage && !existingImageDataUrl) {
      setErrorMessage('Please upload an image file for this sneaker.');
      return;
    }

    const input: ProductInput = {
      id: editingProduct?.id,
      name,
      category,
      price: numericPrice,
      isNew,
      active,
      colorway,
      description,
      materials,
      fitNote,
      imagePreset,
      uploadedImage: imagePreset === 'custom-upload' ? uploadedImage : null,
      svgPalette: imagePreset === 'custom-svg' ? svgPalette : undefined,
      sortOrder: Number(sortOrder) || 10,
    };

    setSaving(true);
    try {
      const savedId = await saveProduct(input, Boolean(editingProduct));
      await Promise.all([loadAdminList(), onCatalogUpdated()]);
      setStatusMessage(
        editingProduct
          ? `Saved changes to ${name.trim()}.`
          : `Added ${name.trim()} to HavenFits254 and generated its promo flyer.`
      );
      setFormOpen(false);

      if (!editingProduct) {
        const createdProduct: SneakerProduct = {
          id: savedId,
          name: name.trim(),
          category,
          price: numericPrice,
          isNew,
          active,
          sortOrder: Number(sortOrder) || 10,
          colorway: colorway.trim(),
          description: description.trim(),
          materials: materials.trim(),
          fitNote: fitNote.trim(),
          imagePreset,
          imageDataUrl:
            imagePreset === 'custom-upload'
              ? (uploadedImage?.dataUrl ?? existingImageDataUrl)
              : undefined,
          svgPalette: imagePreset === 'custom-svg' ? svgPalette : undefined,
        };
        setFlyerAutoCreated(true);
        setFlyerProduct(createdProduct);
      }
    } catch {
      setErrorMessage('Could not save sneaker. Make sure all fields are valid.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, itemName: string) => {
    setErrorMessage('');
    setStatusMessage('');
    try {
      await deleteProduct(id);
      setConfirmDeleteId(null);
      await Promise.all([loadAdminList(), onCatalogUpdated()]);
      setStatusMessage(`Removed ${itemName}.`);
    } catch {
      setErrorMessage('Failed to delete sneaker.');
    }
  };

  const handleHeroFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMessage('');
    setProcessingHeroImage(true);
    try {
      const processed = await processProductImageFile(file);
      setUploadedHeroImage(processed);
      setRemoveCustomHeroImage(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to process hero image.');
    } finally {
      setProcessingHeroImage(false);
    }
  };

  const handleSavePageContent = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    setSavingPage(true);
    try {
      await saveSiteContent(pageForm, uploadedHeroImage, removeCustomHeroImage);
      await onSiteContentUpdated();
      setUploadedHeroImage(null);
      setRemoveCustomHeroImage(false);
      setStatusMessage('Storefront page content published.');
    } catch {
      setErrorMessage('Could not save page content. Check field lengths and try again.');
    } finally {
      setSavingPage(false);
    }
  };

  const handleResetPageContent = async () => {
    setErrorMessage('');
    setStatusMessage('');
    setSavingPage(true);
    try {
      await resetSiteContent();
      await onSiteContentUpdated();
      setPageForm(DEFAULT_SITE_CONTENT);
      setUploadedHeroImage(null);
      setRemoveCustomHeroImage(false);
      setConfirmResetPage(false);
      setStatusMessage('Restored default HavenFits254 page copy.');
    } catch {
      setErrorMessage('Could not reset page content.');
    } finally {
      setSavingPage(false);
    }
  };

  const handleClearAllStock = async () => {
    setClearingAll(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      await clearAllProducts(adminProducts.map((p) => p.id));
      setConfirmClearAll(false);
      await Promise.all([loadAdminList(), onCatalogUpdated()]);
      setStatusMessage('Cleared all stock from the store. Ready for your new pairs.');
    } catch {
      setErrorMessage('Could not clear stock right now.');
    } finally {
      setClearingAll(false);
    }
  };

  const handleOrderStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setErrorMessage('');
    setUpdatingOrderId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus);
      setAdminOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
      );
      setStatusMessage(`Updated order status to ${ORDER_STATUS_LABELS[nextStatus]}.`);
    } catch {
      setErrorMessage('Could not update order status.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string, orderNumber: string) => {
    setErrorMessage('');
    setStatusMessage('');
    try {
      await deleteOrder(orderId);
      setConfirmDeleteOrderId(null);
      setAdminOrders((prev) => prev.filter((o) => o.id !== orderId));
      setStatusMessage(`Deleted order ${orderNumber}.`);
    } catch {
      setErrorMessage('Could not delete order.');
    }
  };

  const newOrdersCount = adminOrders.filter((o) => o.status === 'new').length;

  const activeUploadedPreview = uploadedImage?.dataUrl ?? existingImageDataUrl;

  const previewProduct: SneakerProduct = {
    id: editingProduct?.id ?? 'preview',
    name: name || 'New Sneaker',
    category,
    price: Number(price) || 8500,
    isNew,
    active,
    colorway: colorway || 'Blush Pink',
    description,
    materials,
    fitNote,
    imagePreset,
    imageDataUrl: activeUploadedPreview,
    svgPalette,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="HavenFits254 Store Admin"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close admin panel"
        className="hf-animate-fade absolute inset-0 cursor-pointer bg-[#1E1318]/45 backdrop-blur-[2px]"
      />

      <aside className="hf-animate-drawer relative z-10 flex h-full w-full max-w-[540px] flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#F3E3EA] px-6 py-4">
          <div className="flex items-center gap-2.5">
            {activeTab === 'catalog' && formOpen && (
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Back to catalog list"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#EED3DD] text-[#1E1318] transition-colors hover:bg-[#FFF5F8]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div>
              <h2 className="text-lg font-bold tracking-tight text-[#1E1318]">
                {activeTab === 'catalog' && formOpen
                  ? editingProduct
                    ? `Edit ${editingProduct.name}`
                    : 'Add New Sneaker'
                  : 'HavenFits254 Admin'}
              </h2>
              {user && isAdmin && !(activeTab === 'catalog' && formOpen) && (
                <p className="text-xs text-[#6E5660]">Signed in as {user.email}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#EED3DD] px-3 text-xs font-semibold text-[#422E37] transition-colors hover:border-[#BE185D] hover:bg-[#FFF5F8] hover:text-[#BE185D]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#EED3DD] text-[#1E1318] transition-colors hover:bg-[#FFF5F8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {authReady && user && isAdmin && !(activeTab === 'catalog' && formOpen) && (
          <div className="grid grid-cols-3 gap-1.5 border-b border-[#F3E3EA] bg-[#FFF9FB] px-4 py-2.5 sm:px-6">
            <button
              type="button"
              onClick={() => {
                setActiveTab('catalog');
                setErrorMessage('');
                setStatusMessage('');
              }}
              className={`inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold transition-all ${
                activeTab === 'catalog'
                  ? 'bg-[#BE185D] text-white shadow-xs'
                  : 'bg-white text-[#422E37] hover:bg-[#FCEEF3]'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
              <span>Catalog</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('orders');
                setErrorMessage('');
                setStatusMessage('');
                void loadAdminOrders();
              }}
              className={`inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold transition-all ${
                activeTab === 'orders'
                  ? 'bg-[#BE185D] text-white shadow-xs'
                  : 'bg-white text-[#422E37] hover:bg-[#FCEEF3]'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5 shrink-0" />
              <span>Orders</span>
              {newOrdersCount > 0 && (
                <span
                  className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                    activeTab === 'orders'
                      ? 'bg-white text-[#BE185D]'
                      : 'bg-[#BE185D] text-white'
                  }`}
                >
                  {newOrdersCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('page');
                setErrorMessage('');
                setStatusMessage('');
              }}
              className={`inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold transition-all ${
                activeTab === 'page'
                  ? 'bg-[#BE185D] text-white shadow-xs'
                  : 'bg-white text-[#422E37] hover:bg-[#FCEEF3]'
              }`}
            >
              <FileText className="h-3.5 w-3.5 shrink-0" />
              <span>Page Copy</span>
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6">
          {!authReady ? (
            <div className="flex h-64 items-center justify-center text-sm text-[#6E5660]">
              Checking admin session...
            </div>
          ) : !user ? (
            <div className="mx-auto flex max-w-sm flex-col items-center justify-center py-12 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FCEEF3] text-[#BE185D]">
                <Lock className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold text-[#1E1318]">Admin Account Sign-In</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#6E5660]">
                Sign in with your Google admin account to add new sneakers, update Kenya shilling
                prices, or hide sold-out pairs.
              </p>

              {authError && (
                <div className="mt-4 w-full rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                  {authError}
                </div>
              )}

              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleSignIn}
                className="mt-6 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#BE185D] px-6 text-sm font-semibold text-white transition-all duration-150 hf-ease hover:bg-[#9D174D] disabled:opacity-60"
              >
                {authLoading ? 'Signing in...' : 'Sign in with Google'}
              </button>
            </div>
          ) : !isAdmin ? (
            <div className="mx-auto flex max-w-sm flex-col items-center justify-center py-12 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-700">
                <ShieldAlert className="h-7 w-7" />
              </div>
              <h3 className="text-xl font-bold text-[#1E1318]">Admin Access Required</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#6E5660]">
                You’re currently signed in as{' '}
                <span className="font-semibold text-[#1E1318]">{user.email}</span>, which doesn’t
                have store editor permissions.
              </p>
              <button
                type="button"
                onClick={handleSignOut}
                className="mt-6 inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-[#1E1318] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#BE185D]"
              >
                Switch Google Account
              </button>
            </div>
          ) : activeTab === 'orders' ? (
            <div className="space-y-4">
              {statusMessage && (
                <div className="hf-animate-fade flex items-center gap-2 rounded-xl border border-[#F0D5DF] bg-[#FCEEF3] px-4 py-3 text-xs font-semibold text-[#9D174D]">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {errorMessage && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                  {errorMessage}
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#6E5660] tabular-nums">
                  {adminOrders.length} {adminOrders.length === 1 ? 'order' : 'orders'}
                  {newOrdersCount > 0 ? ` · ${newOrdersCount} new` : ''}
                </div>
                <button
                  type="button"
                  disabled={loadingOrders}
                  onClick={() => void loadAdminOrders()}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#EED3DD] bg-[#FFF9FB] px-3 text-xs font-semibold text-[#422E37] transition-colors hover:border-[#BE185D] hover:bg-[#FCEEF3] disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
                  Refresh Orders
                </button>
              </div>

              {loadingOrders ? (
                <div className="py-12 text-center text-sm text-[#6E5660]">
                  Loading customer orders...
                </div>
              ) : adminOrders.length === 0 ? (
                <div className="rounded-2xl border border-[#F0D5DF] bg-[#FFF9FB] p-8 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCEEF3] text-[#BE185D]">
                    <ClipboardList className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-semibold text-[#1E1318]">No orders placed yet</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#6E5660]">
                    Whenever a shopper completes checkout in their bag, their order, contact phone,
                    delivery address, and items will appear right here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {adminOrders.map((order) => (
                    <div
                      key={order.id}
                      className="space-y-3 rounded-2xl border border-[#F0D5DF] bg-white p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-[#1E1318] tabular-nums">
                              {order.orderNumber}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                STATUS_BADGE_CLASS[order.status]
                              }`}
                            >
                              {ORDER_STATUS_LABELS[order.status]}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#8C5A6E]">
                            {new Date(order.createdAtMs).toLocaleString('en-KE', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}{' '}
                            · {order.paymentMethod}
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-sm font-bold text-[#BE185D] tabular-nums">
                            {formatKsh(order.total)}
                          </div>
                          <div className="text-[11px] text-[#6E5660] tabular-nums">
                            {order.shippingFee === 0
                              ? 'Free delivery'
                              : `Incl. ${formatKsh(order.shippingFee)} delivery`}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1 rounded-xl bg-[#FFF9FB] p-3 text-xs text-[#422E37]">
                        <div className="font-semibold text-[#1E1318]">{order.customerName}</div>
                        <div className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-[#BE185D]" />
                          <a
                            href={`tel:${buildTelHref(order.phone)}`}
                            className="font-medium hover:text-[#BE185D]"
                          >
                            {order.phone}
                          </a>
                        </div>
                        <div className="flex items-start gap-1.5">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#BE185D]" />
                          <span>{order.address}</span>
                        </div>
                        {order.deliveryNote && (
                          <div className="pt-0.5 text-[11px] text-[#6E5660]">
                            Note: {order.deliveryNote}
                          </div>
                        )}
                      </div>

                      <div className="space-y-1 border-t border-[#F3E3EA] pt-2.5 text-xs">
                        {order.items.map((item, idx) => (
                          <div
                            key={`${order.id}-${item.productId}-${item.size}-${idx}`}
                            className="flex items-center justify-between gap-2 text-[#422E37]"
                          >
                            <span className="truncate">
                              <span className="font-semibold text-[#1E1318]">{item.qty}×</span>{' '}
                              {item.name}{' '}
                              <span className="text-[#8C5A6E]">(US {item.size})</span>
                            </span>
                            <span className="shrink-0 font-medium tabular-nums">
                              {formatKsh(item.price * item.qty)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3E3EA] pt-2.5">
                        <select
                          aria-label={`Update status for ${order.orderNumber}`}
                          value={order.status}
                          disabled={updatingOrderId === order.id}
                          onChange={(e) =>
                            void handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                          }
                          className="h-9 cursor-pointer rounded-lg border border-[#EED3DD] bg-[#FFF9FB] px-2.5 text-xs font-semibold text-[#1E1318] focus:border-[#BE185D] focus:outline-none disabled:opacity-60"
                        >
                          {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {ORDER_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-1.5">
                          <a
                            href={buildWhatsAppHref(
                              order.phone,
                              `Hi ${order.customerName}, thank you for your HavenFits254 order ${order.orderNumber} (${formatKsh(
                                order.total
                              )})! We are confirming your delivery to ${order.address}.`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#BE185D] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#9D174D]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WhatsApp
                          </a>

                          {confirmDeleteOrderId === order.id ? (
                            <button
                              type="button"
                              onClick={() => void handleDeleteOrder(order.id, order.orderNumber)}
                              className="inline-flex h-9 cursor-pointer items-center rounded-lg bg-rose-700 px-2.5 text-xs font-semibold text-white hover:bg-rose-800"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOrderId(order.id)}
                              aria-label={`Delete order ${order.orderNumber}`}
                              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#EED3DD] text-[#6E5660] transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : activeTab === 'page' ? (
            <form onSubmit={handleSavePageContent} className="space-y-6">
              {statusMessage && (
                <div className="hf-animate-fade flex items-center gap-2 rounded-xl border border-[#F0D5DF] bg-[#FCEEF3] px-4 py-3 text-xs font-semibold text-[#9D174D]">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {errorMessage && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                  {errorMessage}
                </div>
              )}

              {/* Announcement & Hero */}
              <fieldset className="space-y-3 rounded-2xl border border-[#F0D5DF] bg-[#FFF9FB] p-4">
                <legend className="px-1.5 text-xs font-bold tracking-wider text-[#BE185D] uppercase">
                  Announcement &amp; Hero Banner
                </legend>

                <div>
                  <label htmlFor="page-announcement" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Top Announcement Bar
                  </label>
                  <input
                    id="page-announcement"
                    type="text"
                    required
                    minLength={2}
                    maxLength={180}
                    value={pageForm.announcementText}
                    onChange={(e) =>
                      setPageForm((f) => ({ ...f, announcementText: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-[#E7CDD7] bg-white px-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="page-eyebrow" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Hero Eyebrow Tagline
                  </label>
                  <input
                    id="page-eyebrow"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={pageForm.heroEyebrow}
                    onChange={(e) => setPageForm((f) => ({ ...f, heroEyebrow: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-[#E7CDD7] bg-white px-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="page-hero-title" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Hero Main Headline
                  </label>
                  <input
                    id="page-hero-title"
                    type="text"
                    required
                    minLength={4}
                    maxLength={160}
                    value={pageForm.heroTitle}
                    onChange={(e) => setPageForm((f) => ({ ...f, heroTitle: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-[#E7CDD7] bg-white px-3 text-sm font-semibold text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="page-hero-sub" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Hero Description
                  </label>
                  <textarea
                    id="page-hero-sub"
                    required
                    rows={3}
                    minLength={10}
                    maxLength={400}
                    value={pageForm.heroSubtitle}
                    onChange={(e) => setPageForm((f) => ({ ...f, heroSubtitle: e.target.value }))}
                    className="w-full rounded-xl border border-[#E7CDD7] bg-white p-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="page-cta-1" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                      Primary Button
                    </label>
                    <input
                      id="page-cta-1"
                      type="text"
                      required
                      minLength={2}
                      maxLength={48}
                      value={pageForm.heroPrimaryCta}
                      onChange={(e) =>
                        setPageForm((f) => ({ ...f, heroPrimaryCta: e.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-[#E7CDD7] bg-white px-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="page-cta-2" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                      Secondary Button
                    </label>
                    <input
                      id="page-cta-2"
                      type="text"
                      required
                      minLength={2}
                      maxLength={48}
                      value={pageForm.heroSecondaryCta}
                      onChange={(e) =>
                        setPageForm((f) => ({ ...f, heroSecondaryCta: e.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-[#E7CDD7] bg-white px-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-[#1E1318]">
                    Hero Banner Photo
                  </span>
                  <input
                    ref={heroFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleHeroFileChange}
                    className="sr-only"
                    aria-label="Upload hero banner photo"
                  />
                  <div className="flex items-center gap-3 rounded-xl border border-[#E7CDD7] bg-white p-3">
                    <img
                      src={
                        uploadedHeroImage?.dataUrl ??
                        (!removeCustomHeroImage ? pageForm.heroImageDataUrl : undefined) ??
                        HERO_IMAGE
                      }
                      alt="Hero banner preview"
                      className="h-14 w-20 shrink-0 rounded-lg border border-[#F0D5DF] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[#1E1318]">
                        {processingHeroImage
                          ? 'Optimizing photo...'
                          : uploadedHeroImage
                          ? `New photo ready (${uploadedHeroImage.sizeKb} KB)`
                          : !removeCustomHeroImage && pageForm.heroImageDataUrl
                          ? 'Custom hero photo active'
                          : 'Default HavenFits254 studio photo'}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={processingHeroImage}
                          onClick={() => heroFileInputRef.current?.click()}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-[#BE185D] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#9D174D] disabled:opacity-60"
                        >
                          <Upload className="h-3 w-3" />
                          Change Photo
                        </button>
                        {(uploadedHeroImage || (!removeCustomHeroImage && pageForm.heroImageDataUrl)) && (
                          <button
                            type="button"
                            onClick={() => {
                              setUploadedHeroImage(null);
                              setRemoveCustomHeroImage(true);
                            }}
                            className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-[#EED3DD] px-2.5 text-[11px] font-semibold text-[#422E37] hover:bg-[#FFF5F8]"
                          >
                            Use Default
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </fieldset>

              {/* Catalog Heading */}
              <fieldset className="space-y-3 rounded-2xl border border-[#F0D5DF] bg-[#FFF9FB] p-4">
                <legend className="px-1.5 text-xs font-bold tracking-wider text-[#BE185D] uppercase">
                  Collection Section
                </legend>
                <div>
                  <label htmlFor="page-cat-title" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Section Title
                  </label>
                  <input
                    id="page-cat-title"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={pageForm.catalogTitle}
                    onChange={(e) => setPageForm((f) => ({ ...f, catalogTitle: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-[#E7CDD7] bg-white px-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="page-cat-sub" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Section Subtitle
                  </label>
                  <input
                    id="page-cat-sub"
                    type="text"
                    required
                    minLength={4}
                    maxLength={220}
                    value={pageForm.catalogSubtitle}
                    onChange={(e) =>
                      setPageForm((f) => ({ ...f, catalogSubtitle: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-[#E7CDD7] bg-white px-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                </div>
              </fieldset>

              {/* Delivery & Fit Cards */}
              <fieldset className="space-y-3 rounded-2xl border border-[#F0D5DF] bg-[#FFF9FB] p-4">
                <legend className="px-1.5 text-xs font-bold tracking-wider text-[#BE185D] uppercase">
                  Delivery &amp; Fit Cards
                </legend>
                <div className="space-y-2 rounded-xl border border-[#F0D5DF] bg-white p-3">
                  <input
                    type="text"
                    required
                    aria-label="Feature card 1 title"
                    minLength={2}
                    maxLength={80}
                    value={pageForm.feature1Title}
                    onChange={(e) => setPageForm((f) => ({ ...f, feature1Title: e.target.value }))}
                    className="h-9 w-full rounded-lg border border-[#E7CDD7] px-2.5 text-xs font-semibold text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                  <textarea
                    required
                    rows={2}
                    aria-label="Feature card 1 description"
                    minLength={5}
                    maxLength={320}
                    value={pageForm.feature1Body}
                    onChange={(e) => setPageForm((f) => ({ ...f, feature1Body: e.target.value }))}
                    className="w-full rounded-lg border border-[#E7CDD7] p-2.5 text-xs text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                </div>
                <div className="space-y-2 rounded-xl border border-[#F0D5DF] bg-white p-3">
                  <input
                    type="text"
                    required
                    aria-label="Feature card 2 title"
                    minLength={2}
                    maxLength={80}
                    value={pageForm.feature2Title}
                    onChange={(e) => setPageForm((f) => ({ ...f, feature2Title: e.target.value }))}
                    className="h-9 w-full rounded-lg border border-[#E7CDD7] px-2.5 text-xs font-semibold text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                  <textarea
                    required
                    rows={2}
                    aria-label="Feature card 2 description"
                    minLength={5}
                    maxLength={320}
                    value={pageForm.feature2Body}
                    onChange={(e) => setPageForm((f) => ({ ...f, feature2Body: e.target.value }))}
                    className="w-full rounded-lg border border-[#E7CDD7] p-2.5 text-xs text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                </div>
                <div className="space-y-2 rounded-xl border border-[#F0D5DF] bg-white p-3">
                  <input
                    type="text"
                    required
                    aria-label="Feature card 3 title"
                    minLength={2}
                    maxLength={80}
                    value={pageForm.feature3Title}
                    onChange={(e) => setPageForm((f) => ({ ...f, feature3Title: e.target.value }))}
                    className="h-9 w-full rounded-lg border border-[#E7CDD7] px-2.5 text-xs font-semibold text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                  <textarea
                    required
                    rows={2}
                    aria-label="Feature card 3 description"
                    minLength={5}
                    maxLength={320}
                    value={pageForm.feature3Body}
                    onChange={(e) => setPageForm((f) => ({ ...f, feature3Body: e.target.value }))}
                    className="w-full rounded-lg border border-[#E7CDD7] p-2.5 text-xs text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                </div>
              </fieldset>

              {/* Newsletter & Contact/Footer */}
              <fieldset className="space-y-3 rounded-2xl border border-[#F0D5DF] bg-[#FFF9FB] p-4">
                <legend className="px-1.5 text-xs font-bold tracking-wider text-[#BE185D] uppercase">
                  Newsletter, Contact &amp; Footer
                </legend>
                <div>
                  <label htmlFor="page-news-title" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Newsletter Heading
                  </label>
                  <input
                    id="page-news-title"
                    type="text"
                    required
                    minLength={4}
                    maxLength={140}
                    value={pageForm.newsletterTitle}
                    onChange={(e) =>
                      setPageForm((f) => ({ ...f, newsletterTitle: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-[#E7CDD7] bg-white px-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="page-news-sub" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Newsletter Description
                  </label>
                  <textarea
                    id="page-news-sub"
                    required
                    rows={2}
                    minLength={5}
                    maxLength={280}
                    value={pageForm.newsletterSubtitle}
                    onChange={(e) =>
                      setPageForm((f) => ({ ...f, newsletterSubtitle: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E7CDD7] bg-white p-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="page-footer-tag" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Footer Store Bio
                  </label>
                  <textarea
                    id="page-footer-tag"
                    required
                    rows={2}
                    minLength={5}
                    maxLength={240}
                    value={pageForm.footerTagline}
                    onChange={(e) => setPageForm((f) => ({ ...f, footerTagline: e.target.value }))}
                    className="w-full rounded-xl border border-[#E7CDD7] bg-white p-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="page-phone" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                      Phone / WhatsApp
                    </label>
                    <input
                      id="page-phone"
                      type="text"
                      required
                      minLength={4}
                      maxLength={40}
                      value={pageForm.contactPhone}
                      onChange={(e) =>
                        setPageForm((f) => ({ ...f, contactPhone: e.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-[#E7CDD7] bg-white px-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="page-hours" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                      Opening Hours
                    </label>
                    <input
                      id="page-hours"
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={pageForm.shopHours}
                      onChange={(e) => setPageForm((f) => ({ ...f, shopHours: e.target.value }))}
                      className="h-10 w-full rounded-xl border border-[#E7CDD7] bg-white px-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="page-email" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Store Email
                  </label>
                  <input
                    id="page-email"
                    type="email"
                    required
                    minLength={5}
                    maxLength={120}
                    value={pageForm.contactEmail}
                    onChange={(e) => setPageForm((f) => ({ ...f, contactEmail: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-[#E7CDD7] bg-white px-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="page-location" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Shop Address
                  </label>
                  <input
                    id="page-location"
                    type="text"
                    required
                    minLength={3}
                    maxLength={140}
                    value={pageForm.shopLocation}
                    onChange={(e) => setPageForm((f) => ({ ...f, shopLocation: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-[#E7CDD7] bg-white px-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:outline-none"
                  />
                </div>
              </fieldset>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {confirmResetPage ? (
                  <button
                    type="button"
                    disabled={savingPage}
                    onClick={handleResetPageContent}
                    className="inline-flex h-12 cursor-pointer items-center gap-1.5 rounded-xl bg-rose-700 px-4 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
                  >
                    Confirm Reset
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={savingPage}
                    onClick={() => setConfirmResetPage(true)}
                    className="inline-flex h-12 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E7CDD7] bg-white px-4 text-xs font-semibold text-[#422E37] transition-colors hover:border-[#BE185D] hover:bg-[#FFF5F8] disabled:opacity-60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Defaults
                  </button>
                )}

                <button
                  type="submit"
                  disabled={savingPage || processingHeroImage}
                  className="inline-flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#BE185D] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#9D174D] disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  {savingPage ? 'Publishing...' : 'Publish Page Changes'}
                </button>
              </div>
            </form>
          ) : formOpen ? (
            <form onSubmit={handleSave} className="space-y-4">
              {errorMessage && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                  {errorMessage}
                </div>
              )}

              <div className="overflow-hidden rounded-2xl border border-[#F0D5DF]">
                <SneakerVisual product={previewProduct} className="aspect-[16/9] w-full" hoverZoom={false} />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="admin-name" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Sneaker Name
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Nairobi Pink Runner"
                    className="h-11 w-full rounded-xl border border-[#E7CDD7] bg-[#FFF9FB] px-3.5 text-sm text-[#1E1318] focus:border-[#BE185D] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="admin-cat" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Category
                  </label>
                  <select
                    id="admin-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProductCategory)}
                    className="h-11 w-full rounded-xl border border-[#E7CDD7] bg-[#FFF9FB] px-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:bg-white focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="admin-price" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Price (KSh)
                  </label>
                  <input
                    id="admin-price"
                    type="number"
                    required
                    min={500}
                    max={500000}
                    step={50}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#E7CDD7] bg-[#FFF9FB] px-3.5 text-sm font-semibold text-[#1E1318] tabular-nums focus:border-[#BE185D] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="admin-colorway" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Colorway
                  </label>
                  <input
                    id="admin-colorway"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={colorway}
                    onChange={(e) => setColorway(e.target.value)}
                    placeholder="Blush Pink / Chalk"
                    className="h-11 w-full rounded-xl border border-[#E7CDD7] bg-[#FFF9FB] px-3.5 text-sm text-[#1E1318] focus:border-[#BE185D] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="admin-order" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Display Order
                  </label>
                  <input
                    id="admin-order"
                    type="number"
                    min={0}
                    max={10000}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#E7CDD7] bg-[#FFF9FB] px-3.5 text-sm text-[#1E1318] tabular-nums focus:border-[#BE185D] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-[#1E1318]">
                  Sneaker Visual
                </span>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {STUDIO_IMAGE_PRESETS.map((preset) => {
                    const selected = imagePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setImagePreset(preset.id)}
                        className={`cursor-pointer overflow-hidden rounded-xl border p-1 text-left transition-all ${
                          selected
                            ? 'border-[#BE185D] bg-[#FCEEF3]'
                            : 'border-[#EED3DD] bg-white hover:border-[#BE185D]'
                        }`}
                      >
                        <img
                          src={preset.src}
                          alt={preset.label}
                          className="aspect-[4/3] w-full rounded-lg object-cover"
                        />
                        <div className="mt-1 truncate px-1 text-[11px] font-medium text-[#1E1318]">
                          {preset.label}
                        </div>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setImagePreset('custom-upload');
                      if (!activeUploadedPreview) {
                        fileInputRef.current?.click();
                      }
                    }}
                    className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center text-xs font-medium transition-all ${
                      imagePreset === 'custom-upload'
                        ? 'border-[#BE185D] bg-[#FCEEF3] text-[#9D174D]'
                        : 'border-[#EED3DD] bg-[#FFF9FB] text-[#422E37] hover:border-[#BE185D]'
                    }`}
                  >
                    <ImagePlus className="h-4 w-4" />
                    <span>Upload Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImagePreset('custom-svg')}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border p-2 text-center text-xs font-medium transition-all ${
                      imagePreset === 'custom-svg'
                        ? 'border-[#BE185D] bg-[#FCEEF3] text-[#9D174D]'
                        : 'border-[#EED3DD] bg-[#FFF9FB] text-[#422E37] hover:border-[#BE185D]'
                    }`}
                  >
                    Custom Colors
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileInputChange}
                  className="sr-only"
                  aria-label="Upload sneaker image file"
                />

                {imagePreset === 'custom-upload' && (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={handleDrop}
                    className={`mt-2.5 rounded-xl border-2 border-dashed p-4 transition-colors ${
                      dragActive
                        ? 'border-[#BE185D] bg-[#FCEEF3]'
                        : 'border-[#E7CDD7] bg-[#FFF9FB]'
                    }`}
                  >
                    {activeUploadedPreview ? (
                      <div className="flex items-center gap-3">
                        <img
                          src={activeUploadedPreview}
                          alt="Uploaded sneaker preview"
                          className="h-14 w-18 shrink-0 rounded-lg border border-[#EED3DD] object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#1E1318]">
                            {processingImage
                              ? 'Optimizing image...'
                              : uploadedImage
                              ? `Ready (${uploadedImage.width}×${uploadedImage.height} · ${uploadedImage.sizeKb} KB)`
                              : 'Uploaded sneaker photo attached'}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#6E5660]">
                            Drop a new photo here or replace below
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={processingImage}
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#EED3DD] bg-white px-3 text-xs font-semibold text-[#1E1318] transition-colors hover:border-[#BE185D] hover:bg-[#FCEEF3] disabled:opacity-60"
                        >
                          <Upload className="h-3.5 w-3.5 text-[#BE185D]" />
                          Change
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-2 text-center">
                        <Upload className="mb-1.5 h-5 w-5 text-[#BE185D]" />
                        <p className="text-xs font-semibold text-[#1E1318]">
                          {processingImage
                            ? 'Optimizing your photo...'
                            : 'Choose or drop a sneaker photo from your device'}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6E5660]">
                          JPG, PNG, or WebP · Automatically resized for fast storefront loading
                        </p>
                        <button
                          type="button"
                          disabled={processingImage}
                          onClick={() => fileInputRef.current?.click()}
                          className="mt-3 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#BE185D] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9D174D] disabled:opacity-60"
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          {processingImage ? 'Optimizing...' : 'Select Image'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {imagePreset === 'custom-svg' && (
                  <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-xl border border-[#F0D5DF] bg-[#FFF9FB] p-3">
                    <label className="flex items-center justify-between gap-2 text-xs text-[#422E37]">
                      <span>Upper</span>
                      <input
                        type="color"
                        value={svgPalette.upper}
                        onChange={(e) =>
                          setSvgPalette((p) => ({ ...p, upper: e.target.value }))
                        }
                        className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 text-xs text-[#422E37]">
                      <span>Accent</span>
                      <input
                        type="color"
                        value={svgPalette.accent}
                        onChange={(e) =>
                          setSvgPalette((p) => ({ ...p, accent: e.target.value }))
                        }
                        className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 text-xs text-[#422E37]">
                      <span>Sole</span>
                      <input
                        type="color"
                        value={svgPalette.sole}
                        onChange={(e) =>
                          setSvgPalette((p) => ({ ...p, sole: e.target.value }))
                        }
                        className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
                      />
                    </label>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="admin-desc" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                  Description
                </label>
                <textarea
                  id="admin-desc"
                  required
                  rows={3}
                  minLength={5}
                  maxLength={400}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe comfort, cushioning, and where it shines..."
                  className="w-full rounded-xl border border-[#E7CDD7] bg-[#FFF9FB] p-3 text-sm text-[#1E1318] focus:border-[#BE185D] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="admin-mat" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Materials
                  </label>
                  <input
                    id="admin-mat"
                    type="text"
                    required
                    minLength={2}
                    maxLength={160}
                    value={materials}
                    onChange={(e) => setMaterials(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#E7CDD7] bg-[#FFF9FB] px-3.5 text-sm text-[#1E1318] focus:border-[#BE185D] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="admin-fit" className="mb-1 block text-xs font-semibold text-[#1E1318]">
                    Fit Note
                  </label>
                  <input
                    id="admin-fit"
                    type="text"
                    required
                    minLength={2}
                    maxLength={160}
                    value={fitNote}
                    onChange={(e) => setFitNote(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#E7CDD7] bg-[#FFF9FB] px-3.5 text-sm text-[#1E1318] focus:border-[#BE185D] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#1E1318]">
                  <input
                    type="checkbox"
                    checked={isNew}
                    onChange={(e) => setIsNew(e.target.checked)}
                    className="h-4 w-4 accent-[#BE185D]"
                  />
                  Mark as Just Landed
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#1E1318]">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="h-4 w-4 accent-[#BE185D]"
                  />
                  Visible on storefront
                </label>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="inline-flex h-12 flex-1 cursor-pointer items-center justify-center rounded-xl border border-[#E7CDD7] bg-white px-4 text-sm font-semibold text-[#1E1318] transition-colors hover:bg-[#FFF5F8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-12 flex-[2] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#BE185D] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#9D174D] disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Publish Sneaker'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {statusMessage && (
                <div className="hf-animate-fade flex items-center gap-2 rounded-xl border border-[#F0D5DF] bg-[#FCEEF3] px-4 py-3 text-xs font-semibold text-[#9D174D]">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {errorMessage && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                  {errorMessage}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#BE185D] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#9D174D]"
                >
                  <Plus className="h-4 w-4" />
                  Add Sneaker
                </button>



                {adminProducts.length > 0 && (
                  confirmClearAll ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={clearingAll}
                        onClick={handleClearAllStock}
                        className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-rose-700 px-3.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
                      >
                        {clearingAll ? 'Clearing...' : 'Confirm Clear All'}
                      </button>
                      <button
                        type="button"
                        disabled={clearingAll}
                        onClick={() => setConfirmClearAll(false)}
                        className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-[#EED3DD] bg-white px-3 text-xs font-semibold text-[#422E37] hover:bg-[#FFF5F8]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#EED3DD] bg-white px-3.5 text-xs font-semibold text-rose-700 transition-colors hover:border-rose-300 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Clear All Stock
                    </button>
                  )
                )}
              </div>

              {loadingList ? (
                <div className="py-12 text-center text-sm text-[#6E5660]">
                  Loading catalog from database...
                </div>
              ) : adminProducts.length === 0 ? (
                <div className="rounded-2xl border border-[#F0D5DF] bg-[#FFF9FB] p-8 text-center">
                  <p className="text-sm font-semibold text-[#1E1318]">
                    Your store stock is currently empty
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#6E5660]">
                    Click “Add Sneaker” above to upload your first pair, set its Kenya shilling
                    price, and automatically generate its promotional flyer.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#F3E3EA] rounded-2xl border border-[#F0D5DF] bg-white">
                  {adminProducts.map((item) => (
                    <div key={item.id} className="flex items-center gap-3.5 p-3.5">
                      <SneakerVisual
                        product={item}
                        className="h-16 w-20 shrink-0 rounded-xl"
                        hoverZoom={false}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8C5A6E] uppercase">
                          <span>{item.category}</span>
                          {item.active === false ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#6E5660]">
                                <EyeOff className="h-3 w-3" /> Hidden
                              </span>
                            </>
                          ) : (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#BE185D]">
                                <Eye className="h-3 w-3" /> Live
                              </span>
                            </>
                          )}
                        </div>
                        <div className="truncate text-sm font-bold text-[#1E1318]">{item.name}</div>
                        <div className="text-sm font-semibold text-[#BE185D] tabular-nums">
                          {formatKsh(item.price)}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setFlyerAutoCreated(false);
                            setFlyerProduct(item);
                          }}
                          aria-label={`Create flyer for ${item.name}`}
                          className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[#F0D5DF] bg-[#FFF9FB] px-2.5 text-xs font-semibold text-[#BE185D] transition-colors hover:border-[#BE185D] hover:bg-[#FCEEF3]"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Flyer
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          aria-label={`Edit ${item.name}`}
                          className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[#EED3DD] px-2.5 text-xs font-semibold text-[#1E1318] transition-colors hover:border-[#BE185D] hover:bg-[#FFF5F8]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>

                        {confirmDeleteId === item.id ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id, item.name)}
                            className="inline-flex h-9 cursor-pointer items-center rounded-lg bg-rose-700 px-2.5 text-xs font-semibold text-white hover:bg-rose-800"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label={`Delete ${item.name}`}
                            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#EED3DD] text-[#6E5660] transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>

      <FlyerModal
        product={flyerProduct}
        autoCreated={flyerAutoCreated}
        contactPhone={siteContent.contactPhone || '0711 419729'}
        shopLocation={siteContent.shopLocation || SHOP_LOCATION}
        onClose={() => {
          setFlyerProduct(null);
          setFlyerAutoCreated(false);
        }}
      />
    </div>
  );
}
