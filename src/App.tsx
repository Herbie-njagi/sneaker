import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowRight,
  Check,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import {
  CATEGORIES,
  HERO_IMAGE,
  SIZES,
  formatKsh,
  type Category,
  type SneakerProduct,
} from './data/products';
import { auth, verifyIsAdmin } from './lib/firebase';
import { fetchStorefrontProducts } from './lib/catalogService';
import {
  DEFAULT_SITE_CONTENT,
  buildTelHref,
  buildWhatsAppHref,
  fetchSiteContent,
  type SiteContent,
} from './lib/siteContentService';
import { SneakerVisual } from './components/SneakerVisual';
import { ProductModal } from './components/ProductModal';
import { CartDrawer, type CartItem } from './components/CartDrawer';
import { AdminDrawer } from './components/AdminDrawer';
import { FacebookIcon, InstagramIcon, TwitterXIcon } from './components/SocialIcons';

const CART_STORAGE_KEY = 'havenfits254_bag_v1';

type SortOrder = 'featured' | 'price-asc' | 'price-desc';

export function App() {
  const [filter, setFilter] = useState<Category>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOrder>('featured');
  const [selectedSizes, setSelectedSizes] = useState<Record<string, number>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [modalProduct, setModalProduct] = useState<SneakerProduct | null>(null);
  const [addedFlashId, setAddedFlashId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ name: string; size: number } | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [heroImgError, setHeroImgError] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [catalogProducts, setCatalogProducts] = useState<SneakerProduct[]>([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [siteContent, setSiteContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage read errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage write errors
    }
  }, [cart]);

  const refreshStorefrontCatalog = async () => {
    try {
      const remote = await fetchStorefrontProducts();
      setCatalogProducts(remote);
    } catch {
      setCatalogProducts([]);
    } finally {
      setCatalogLoaded(true);
    }
  };

  const refreshSiteContent = async () => {
    try {
      const content = await fetchSiteContent();
      setSiteContent(content);
      setHeroImgError(false);
    } catch {
      // keep default site copy if offline or uninitialized
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        const adminFlag = await verifyIsAdmin(user);
        setIsAdmin(adminFlag);
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    void refreshStorefrontCatalog();
    void refreshSiteContent();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!addedFlashId) return;
    const timer = window.setTimeout(() => setAddedFlashId(null), 1100);
    return () => window.clearTimeout(timer);
  }, [addedFlashId]);

  const getSizeFor = (productId: string) => selectedSizes[productId] ?? 9;

  const setSizeFor = (productId: string, size: number) => {
    setSelectedSizes((prev) => ({ ...prev, [productId]: size }));
  };

  const addToCart = (product: SneakerProduct, size: number) => {
    setCart((prev) => {
      const idx = prev.findIndex((item) => item.id === product.id && item.size === size);
      if (idx >= 0) {
        return prev.map((item, i) =>
          i === idx ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...prev, { id: product.id, size, qty: 1 }];
    });
    setAddedFlashId(product.id);
    setToast({ name: product.name, size });
  };

  const changeQty = (id: string, size: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === id && item.size === size ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const removeLine = (id: string, size: number) => {
    setCart((prev) => prev.filter((item) => !(item.id === id && item.size === size)));
  };

  const clearCart = () => setCart([]);

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = catalogProducts.filter((p) => {
      const catMatch = filter === 'All' || p.category === filter;
      const queryMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.colorway.toLowerCase().includes(q);
      return catMatch && queryMatch;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [catalogProducts, filter, searchQuery, sortBy]);

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  const handleSubscribe = (e: FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubscribed(true);
    setNewsletterEmail('');
  };

  return (
    <div id="top" className="min-h-screen bg-[#FFF9FB] text-[#1E1318]">
      {/* Three-Zone Header */}
      <header className="sticky top-0 z-40 border-b border-[#F3DCE5] bg-[#FFF9FB]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          <a
            href="#top"
            className="font-display shrink-0 text-xl font-bold tracking-tight whitespace-nowrap text-[#1E1318] transition-opacity hover:opacity-85"
          >
            HavenFits<span className="text-[#BE185D]">254</span>
          </a>

          <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
            <a
              href="#shop"
              onClick={() => setFilter('All')}
              className="shrink-0 border-b border-transparent py-1 text-sm font-medium whitespace-nowrap text-[#422E37] transition-all duration-150 hover:border-[#BE185D] hover:text-[#1E1318]"
            >
              All Pairs
            </a>
            <a
              href="#shop"
              onClick={() => setFilter('Running')}
              className="shrink-0 border-b border-transparent py-1 text-sm font-medium whitespace-nowrap text-[#422E37] transition-all duration-150 hover:border-[#BE185D] hover:text-[#1E1318]"
            >
              Running
            </a>
            <a
              href="#shop"
              onClick={() => setFilter('Basketball')}
              className="shrink-0 border-b border-transparent py-1 text-sm font-medium whitespace-nowrap text-[#422E37] transition-all duration-150 hover:border-[#BE185D] hover:text-[#1E1318]"
            >
              Basketball
            </a>
            <a
              href="#sizing"
              className="shrink-0 border-b border-transparent py-1 text-sm font-medium whitespace-nowrap text-[#422E37] transition-all duration-150 hover:border-[#BE185D] hover:text-[#1E1318]"
            >
              Delivery &amp; Fit
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-1.5 sm:flex">
              <a
                href="https://www.instagram.com/explore/tags/havenfits254/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="HavenFits254 Instagram"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-pink-200 bg-pink-50 text-[#E1306C] transition-opacity hover:opacity-85"
              >
                <InstagramIcon className="h-4 w-4" />
              </a>
              <a
                href="https://twitter.com/search?q=HavenFits254&src=typed_query"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="HavenFits254 X (Twitter)"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-stone-300 bg-stone-100 text-[#000000] transition-opacity hover:opacity-85"
              >
                <TwitterXIcon className="h-4 w-4" />
              </a>
              <a
                href="https://www.facebook.com/search/top?q=HavenFits254"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="HavenFits254 Facebook"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-[#1877F2] transition-opacity hover:opacity-85"
              >
                <FacebookIcon className="h-4 w-4" />
              </a>
            </div>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label="Open shopping bag"
              className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-[#E7CDD7] bg-white px-4 text-sm font-semibold whitespace-nowrap text-[#1E1318] shadow-xs transition-all duration-150 hf-ease hover:border-[#BE185D] hover:bg-[#FFF2F6] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D]"
            >
              <ShoppingBag className="h-4 w-4 text-[#BE185D]" />
              <span>Bag</span>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#BE185D] px-1.5 text-xs font-bold text-white tabular-nums">
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* 1. Storefront Hero */}
        <section className="border-b border-[#F3DCE5] bg-gradient-to-b from-[#FCEEF3] to-[#FFF9FB]">
          <div className="mx-auto grid max-w-6xl items-stretch gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:py-16">
            <div className="flex flex-col justify-center gap-6 lg:col-span-6">
              <div className="font-editorial text-lg font-semibold tracking-normal text-[#BE185D] italic sm:text-xl">
                {siteContent.heroEyebrow}
              </div>

              <h1 className="text-balance text-4xl leading-[1.06] font-bold tracking-tight text-[#1E1318] sm:text-5xl lg:text-[54px]">
                {siteContent.heroTitle}
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-[#5E4852] sm:text-lg">
                {siteContent.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#shop"
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#BE185D] px-7 text-sm font-semibold whitespace-nowrap text-white shadow-sm transition-all duration-150 hf-ease hover:bg-[#9D174D] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D]"
                >
                  {siteContent.heroPrimaryCta}
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#sizing"
                  className="inline-flex h-12 shrink-0 items-center justify-center rounded-full border border-[#DFC0CD] bg-white px-7 text-sm font-semibold whitespace-nowrap text-[#1E1318] transition-colors duration-150 hover:border-[#BE185D] hover:bg-[#FFF5F8]"
                >
                  {siteContent.heroSecondaryCta}
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="group relative h-full min-h-[280px] overflow-hidden rounded-3xl border border-[#EED3DD] bg-[#F4DFE7] shadow-sm">
                {!heroImgError ? (
                  <img
                    src={siteContent.heroImageDataUrl || HERO_IMAGE}
                    alt="HavenFits254 flagship sneaker showcase"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="h-full w-full object-cover transition-transform duration-500 hf-ease group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-2 bg-[#F8E4EC] p-8 text-center">
                    <Sparkles className="h-8 w-8 text-[#BE185D]" />
                    <span className="font-display text-lg font-semibold text-[#1E1318]">
                      HavenFits254 Blush Capsule
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 2. Featured Collection Grid */}
        <section id="shop" className="py-14 sm:py-16">
          <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-3xl font-bold tracking-tight text-[#1E1318] sm:text-4xl">
                  {siteContent.catalogTitle}
                </h2>
                <p className="mt-1 text-sm text-[#6E5660]">
                  {siteContent.catalogSubtitle}
                </p>
              </div>
              <div className="text-sm font-medium text-[#6E5660] tabular-nums">
                Showing {visibleProducts.length} {visibleProducts.length === 1 ? 'pair' : 'pairs'}
              </div>
            </div>

            {/* Interactive Filter Bar, Search & Sort */}
            <div className="flex flex-col gap-3 rounded-2xl border border-[#F0D5DF] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
              <div
                role="group"
                aria-label="Filter by category"
                className="flex flex-wrap items-center gap-1.5"
              >
                {CATEGORIES.map((cat) => {
                  const active = filter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFilter(cat)}
                      aria-pressed={active}
                      className={`h-10 shrink-0 cursor-pointer rounded-xl px-4 text-sm font-medium whitespace-nowrap transition-all duration-150 hf-ease focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] ${
                        active
                          ? 'bg-[#BE185D] text-white shadow-xs'
                          : 'bg-[#FFF5F8] text-[#422E37] hover:bg-[#FCE7F3] hover:text-[#1E1318]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-52">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8C5A6E]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search pairs..."
                    aria-label="Search sneakers"
                    className="h-10 w-full rounded-xl border border-[#EED3DD] bg-[#FFF9FB] pr-3 pl-9 text-sm text-[#1E1318] placeholder:text-[#9D7B89] transition-colors focus:border-[#BE185D] focus:bg-white focus:outline-none"
                  />
                </div>

                <select
                  aria-label="Sort sneakers"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOrder)}
                  className="h-10 cursor-pointer rounded-xl border border-[#EED3DD] bg-[#FFF9FB] px-3 text-sm font-medium text-[#1E1318] transition-colors focus:border-[#BE185D] focus:bg-white focus:outline-none"
                >
                  <option value="featured">Featured</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </div>
            </div>

            {/* 3-Column Product Grid */}
            {!catalogLoaded ? (
              <div className="rounded-2xl border border-[#F0D5DF] bg-white px-6 py-16 text-center text-sm text-[#6E5660]">
                Loading collection...
              </div>
            ) : catalogProducts.length === 0 ? (
              <div className="rounded-2xl border border-[#F0D5DF] bg-white px-6 py-16 text-center">
                <p className="text-base font-semibold text-[#1E1318]">
                  Fresh stock landing soon
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[#6E5660]">
                  We’re preparing our newest pairs for Ronald Ngala Street. Message us on WhatsApp
                  for incoming drops or sign in to Store Admin to publish your first pair.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <a
                    href={buildWhatsAppHref(siteContent.contactPhone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#BE185D] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#9D174D]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Ask on WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => setAdminOpen(true)}
                    className="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl border border-[#E7CDD7] bg-[#FFF9FB] px-5 text-sm font-semibold text-[#1E1318] transition-colors hover:border-[#BE185D] hover:bg-[#FCEEF3]"
                  >
                    Add Pairs in Admin
                  </button>
                </div>
              </div>
            ) : visibleProducts.length === 0 ? (
              <div className="rounded-2xl border border-[#F0D5DF] bg-white px-6 py-16 text-center">
                <p className="text-base font-semibold text-[#1E1318]">
                  Nothing matches that search yet
                </p>
                <p className="mt-1 text-sm text-[#6E5660]">
                  Clear your search or switch back to all categories to see every pair in stock.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFilter('All');
                    setSearchQuery('');
                  }}
                  className="mt-5 inline-flex h-10 cursor-pointer items-center justify-center rounded-xl bg-[#BE185D] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#9D174D]"
                >
                  Show All Pairs
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {visibleProducts.map((product, index) => {
                  const selectedSize = getSizeFor(product.id);
                  const isFlashing = addedFlashId === product.id;
                  return (
                    <article
                      key={product.id}
                      style={{ animationDelay: `${index * 45}ms` }}
                      className="hf-animate-card group flex flex-col overflow-hidden rounded-2xl border border-[#F0D5DF] bg-white transition-all duration-200 hf-ease hover:-translate-y-0.5 hover:border-[#DFB4C4] hover:shadow-md"
                    >
                      <button
                        type="button"
                        onClick={() => setModalProduct(product)}
                        aria-label={`View details for ${product.name}`}
                        className="relative block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D]"
                      >
                        <SneakerVisual product={product} className="aspect-[4/3] w-full" />
                        <span className="pointer-events-none absolute right-3 bottom-3 rounded-lg bg-white/90 px-2.5 py-1 text-xs font-semibold text-[#1E1318] opacity-0 shadow-xs backdrop-blur-xs transition-opacity duration-200 group-hover:opacity-100">
                          Quick View
                        </span>
                      </button>

                      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 text-xs font-medium tracking-wider text-[#8C5A6E] uppercase">
                            <span>{product.category}</span>
                            {product.isNew && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-[#BE185D]">Just Landed</span>
                              </>
                            )}
                          </div>

                          <div className="flex items-baseline justify-between gap-3">
                            <h3 className="text-lg font-bold tracking-tight text-[#1E1318]">
                              <button
                                type="button"
                                onClick={() => setModalProduct(product)}
                                className="cursor-pointer text-left transition-colors hover:text-[#BE185D]"
                              >
                                {product.name}
                              </button>
                            </h3>
                            <span className="shrink-0 text-base font-semibold text-[#1E1318] tabular-nums">
                              {formatKsh(product.price)}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-3">
                          <div>
                            <div className="mb-1.5 flex items-center justify-between text-xs text-[#6E5660]">
                              <span className="font-medium">US Size</span>
                              <span className="tabular-nums">
                                EU {SIZES.find((s) => s.us === selectedSize)?.eu ?? 42}
                              </span>
                            </div>
                            <div className="grid grid-cols-5 gap-1.5">
                              {SIZES.map((s) => {
                                const active = s.us === selectedSize;
                                return (
                                  <button
                                    key={s.us}
                                    type="button"
                                    onClick={() => setSizeFor(product.id, s.us)}
                                    aria-pressed={active}
                                    className={`h-10 cursor-pointer rounded-xl border text-sm font-semibold tabular-nums transition-all duration-150 hf-ease focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] ${
                                      active
                                        ? 'border-[#1E1318] bg-[#1E1318] text-white'
                                        : 'border-[#EED3DD] bg-[#FFF9FB] text-[#1E1318] hover:border-[#BE185D] hover:bg-[#FCEEF3]'
                                    }`}
                                  >
                                    {s.us}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => addToCart(product, selectedSize)}
                            className={`inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all duration-150 hf-ease active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] ${
                              isFlashing
                                ? 'bg-[#1E1318] text-white'
                                : 'bg-[#BE185D] text-white hover:bg-[#9D174D]'
                            }`}
                          >
                            {isFlashing ? (
                              <>
                                <Check className="h-4 w-4" />
                                Added to Bag
                              </>
                            ) : (
                              'Add to Bag'
                            )}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 3. How We Deliver, Swap & Keep You Posted */}
        <section id="sizing" className="border-t border-[#F3DCE5] bg-[#FCEEF3]/60 py-14 sm:py-16">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <div className="grid gap-6 md:grid-cols-3">
              <div className="rounded-2xl border border-[#F0D5DF] bg-white p-6">
                <h3 className="text-base font-bold text-[#1E1318]">{siteContent.feature1Title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#6E5660]">
                  {siteContent.feature1Body}
                </p>
              </div>
              <div className="rounded-2xl border border-[#F0D5DF] bg-white p-6">
                <h3 className="text-base font-bold text-[#1E1318]">{siteContent.feature2Title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#6E5660]">
                  {siteContent.feature2Body}
                </p>
              </div>
              <div className="rounded-2xl border border-[#F0D5DF] bg-white p-6">
                <h3 className="text-base font-bold text-[#1E1318]">{siteContent.feature3Title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#6E5660]">
                  {siteContent.feature3Body}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-semibold">
                  <a
                    href={buildWhatsAppHref(siteContent.contactPhone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#BE185D] transition-colors hover:text-[#9D174D]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Chat on WhatsApp
                  </a>
                  <span aria-hidden="true" className="text-[#DFC0CD]">·</span>
                  <a
                    href={`tel:${buildTelHref(siteContent.contactPhone)}`}
                    className="inline-flex items-center gap-1.5 text-[#1E1318] transition-colors hover:text-[#BE185D]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#BE185D]" />
                    {siteContent.contactPhone}
                  </a>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-6 rounded-2xl border border-[#F0D5DF] bg-white p-6 sm:p-10 lg:flex-row lg:items-center">
              <div className="max-w-lg">
                <h2 className="text-2xl font-bold tracking-tight text-[#1E1318] sm:text-3xl">
                  {siteContent.newsletterTitle}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#6E5660] sm:text-base">
                  {siteContent.newsletterSubtitle}
                </p>
              </div>

              <div className="w-full max-w-md">
                {subscribed ? (
                  <div className="hf-animate-fade flex items-center gap-2.5 rounded-xl border border-[#F0D5DF] bg-[#FCEEF3] px-4 py-3.5 text-sm font-semibold text-[#9D174D]">
                    <Check className="h-4 w-4 shrink-0" />
                    Got you — we’ll email you as soon as the next drop lands.
                  </div>
                ) : (
                  <form onSubmit={handleSubscribe} className="flex flex-col gap-2 sm:flex-row">
                    <label htmlFor="hf-newsletter" className="sr-only">
                      Email address
                    </label>
                    <input
                      id="hf-newsletter"
                      type="email"
                      required
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="h-12 flex-1 rounded-xl border border-[#E7CDD7] bg-[#FFF9FB] px-4 text-sm text-[#1E1318] placeholder:text-[#9D7B89] focus:border-[#BE185D] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="h-12 shrink-0 cursor-pointer rounded-xl bg-[#1E1318] px-6 text-sm font-semibold whitespace-nowrap text-white transition-colors duration-150 hover:bg-[#BE185D]"
                    >
                      Keep Me Posted
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 4. Footer */}
      <footer className="bg-[#1E1318] text-white">
        <div className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="font-display text-xl font-bold tracking-tight text-white">
                HavenFits<span className="text-[#F472B6]">254</span>
              </div>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#D8C2CB]">
                {siteContent.footerTagline}
              </p>
            </div>

            <div className="flex flex-col gap-2 text-sm">
              <div className="mb-1 text-xs font-semibold tracking-wider text-[#F472B6] uppercase">
                Categories
              </div>
              <a
                href="#shop"
                onClick={() => setFilter('Running')}
                className="text-[#E9D7DF] transition-colors hover:text-white"
              >
                Running
              </a>
              <a
                href="#shop"
                onClick={() => setFilter('Basketball')}
                className="text-[#E9D7DF] transition-colors hover:text-white"
              >
                Basketball
              </a>
              <a
                href="#shop"
                onClick={() => setFilter('Trail')}
                className="text-[#E9D7DF] transition-colors hover:text-white"
              >
                Trail
              </a>
              <a
                href="#shop"
                onClick={() => setFilter('Lifestyle')}
                className="text-[#E9D7DF] transition-colors hover:text-white"
              >
                Lifestyle
              </a>
            </div>

            <div className="flex flex-col gap-2 text-sm">
              <div className="mb-1 text-xs font-semibold tracking-wider text-[#F472B6] uppercase">
                Shop Info
              </div>
              <a href="#sizing" className="text-[#E9D7DF] transition-colors hover:text-white">
                Size Guide
              </a>
              <a href="#sizing" className="text-[#E9D7DF] transition-colors hover:text-white">
                Nairobi Rider Delivery
              </a>
              <a href="#sizing" className="text-[#E9D7DF] transition-colors hover:text-white">
                14-Day Size Swaps
              </a>
              <button
                type="button"
                onClick={() => setAdminOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 text-left text-[#F9A8D4] transition-colors hover:text-white"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{isAdmin ? 'Manage Store (Admin)' : 'Store Admin'}</span>
              </button>
            </div>

            <div className="text-sm">
              <div className="mb-2 text-xs font-semibold tracking-wider text-[#F472B6] uppercase">
                Reach Us Directly
              </div>
              <div className="space-y-2 text-[#E9D7DF]">
                <a
                  href={`tel:${buildTelHref(siteContent.contactPhone)}`}
                  className="flex items-center gap-2 transition-colors hover:text-white"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0 text-[#F472B6]" />
                  <span>{siteContent.contactPhone}</span>
                </a>
                <a
                  href={`mailto:${siteContent.contactEmail}`}
                  className="flex items-center gap-2 break-all transition-colors hover:text-white"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[#F472B6]" />
                  <span>{siteContent.contactEmail}</span>
                </a>
                <div className="pt-1">
                  <a
                    href={buildWhatsAppHref(siteContent.contactPhone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#BE185D] px-4 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#9D174D]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Message on WhatsApp
                  </a>
                </div>
                <div className="flex items-start gap-2 pt-1 text-xs text-[#E9D7DF]">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F472B6]" />
                  <span>
                    {siteContent.shopLocation} · {siteContent.shopHours}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-white/12 pt-6 text-xs text-[#C6ABB6]">
            © 2026 HavenFits254. Nairobi, Kenya.
          </div>
        </div>
      </footer>

      {/* Quick-View Modal */}
      <ProductModal
        product={modalProduct}
        selectedSize={modalProduct ? getSizeFor(modalProduct.id) : 9}
        contactPhone={siteContent.contactPhone}
        onSelectSize={(size) => {
          if (modalProduct) setSizeFor(modalProduct.id, size);
        }}
        onAddToCart={addToCart}
        onClose={() => setModalProduct(null)}
      />

      {/* Slide-Over Bag Drawer */}
      <CartDrawer
        open={cartOpen}
        cart={cart}
        products={catalogProducts}
        contactPhone={siteContent.contactPhone}
        onClose={() => setCartOpen(false)}
        onChangeQty={changeQty}
        onRemoveLine={removeLine}
        onClearCart={clearCart}
      />

      {/* Store Admin Drawer */}
      <AdminDrawer
        open={adminOpen}
        authReady={authReady}
        user={currentUser}
        isAdmin={isAdmin}
        siteContent={siteContent}
        onClose={() => setAdminOpen(false)}
        onCatalogUpdated={refreshStorefrontCatalog}
        onSiteContentUpdated={refreshSiteContent}
      />

      {/* Direct WhatsApp Quick-Reach Button */}
      <a
        href={buildWhatsAppHref(siteContent.contactPhone)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Reach out directly on WhatsApp"
        className="fixed right-4 bottom-4 z-30 inline-flex h-11 items-center gap-2 rounded-full border border-[#F0D5DF] bg-[#1E1318] px-4 text-sm font-semibold text-white shadow-lg transition-all duration-150 hf-ease hover:bg-[#BE185D] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] sm:right-6 sm:bottom-6"
      >
        <MessageCircle className="h-4 w-4 text-[#F9A8D4]" />
        <span>WhatsApp</span>
      </a>

      {/* Non-blocking Add-to-Bag Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="hf-animate-toast fixed right-4 bottom-18 z-40 flex items-center gap-3 rounded-2xl border border-[#F0D5DF] bg-[#1E1318] px-4 py-3 text-sm text-white shadow-xl sm:right-6 sm:bottom-20"
        >
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#BE185D] text-white">
            <Check className="h-3.5 w-3.5" />
          </span>
          <span className="max-w-[210px] truncate font-medium">
            {toast.name} (US {toast.size}) added
          </span>
          <button
            type="button"
            onClick={() => {
              setToast(null);
              setCartOpen(true);
            }}
            className="cursor-pointer rounded-lg bg-white/12 px-3 py-1.5 text-xs font-semibold text-[#F9A8D4] transition-colors hover:bg-white/20"
          >
            View Bag
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
