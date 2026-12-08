import { useEffect, useState } from 'react';
import { Check, Copy, Download, Share2, Sparkles, X } from 'lucide-react';
import { formatKsh, type SneakerProduct } from '../data/products';
import {
  buildFlyerPromoCaption,
  generateProductFlyer,
  type FlyerFormat,
  type FlyerTheme,
} from '../lib/flyerGenerator';

interface FlyerModalProps {
  product: SneakerProduct | null;
  autoCreated?: boolean;
  contactPhone: string;
  shopLocation: string;
  onClose: () => void;
}

const HEADLINE_PRESETS = ['NEW ARRIVAL', 'JUST LANDED', 'LIMITED DROP', 'RESTOCK ALERT'];

const THEME_LABELS: { id: FlyerTheme; label: string; swatch: string }[] = [
  { id: 'blush', label: 'Blush', swatch: 'bg-[#FCE7F1] border-[#BE185D]' },
  { id: 'midnight', label: 'Midnight', swatch: 'bg-[#1E1318] border-[#F472B6]' },
  { id: 'studio', label: 'Studio', swatch: 'bg-white border-[#1E1318]' },
];

export function FlyerModal({
  product,
  autoCreated = false,
  contactPhone,
  shopLocation,
  onClose,
}: FlyerModalProps) {
  const [format, setFormat] = useState<FlyerFormat>('square');
  const [theme, setTheme] = useState<FlyerTheme>('blush');
  const [headlineTag, setHeadlineTag] = useState('NEW ARRIVAL');
  const [flyerUrl, setFlyerUrl] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [shareSupported, setShareSupported] = useState(false);

  useEffect(() => {
    if (!product) return;
    setHeadlineTag(product.isNew ? 'NEW ARRIVAL' : 'IN STOCK');
    setCopiedCaption(false);
  }, [product]);

  useEffect(() => {
    setShareSupported(
      typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function'
    );
  }, []);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  useEffect(() => {
    if (!product) {
      setFlyerUrl('');
      return;
    }

    let cancelled = false;
    setGenerating(true);

    generateProductFlyer(product, {
      format,
      theme,
      headlineTag,
      contactPhone,
      shopLocation,
    })
      .then((result) => {
        if (!cancelled) {
          setFlyerUrl(result.dataUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFlyerUrl('');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setGenerating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [product, format, theme, headlineTag, contactPhone, shopLocation]);

  if (!product) return null;

  const safeSlug = product.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'sneaker';
  const fileName = `havenfits254-${safeSlug}-${format}.png`;

  const promoCaption = buildFlyerPromoCaption(product, {
    headlineTag,
    contactPhone,
    shopLocation,
  });

  const handleDownload = () => {
    if (!flyerUrl) return;
    const link = document.createElement('a');
    link.href = flyerUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(promoCaption);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2000);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  const handleNativeShare = async () => {
    if (!flyerUrl || typeof navigator.share !== 'function') return;
    try {
      const response = await fetch(flyerUrl);
      const blob = await response.blob();
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${product.name} — ${formatKsh(product.price)}`,
          text: promoCaption,
          files: [file],
        });
      }
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Promotional flyer for ${product.name}`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close flyer studio"
        className="hf-animate-fade absolute inset-0 cursor-pointer bg-[#1E1318]/65 backdrop-blur-xs"
      />

      <div className="hf-animate-modal relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#F3E3EA] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#BE185D] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{autoCreated ? 'New Arrival Flyer Ready' : 'Promo Flyer Studio'}</span>
            </div>
            <h3 className="truncate text-lg font-bold text-[#1E1318]">
              {product.name} · {formatKsh(product.price)}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close flyer modal"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#F0D5DF] bg-white text-[#1E1318] transition-colors hover:bg-[#FCEEF3]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 overflow-y-auto lg:grid-cols-12">
          {/* Live Canvas Preview */}
          <div className="flex items-center justify-center bg-[#FAF2F5] p-5 sm:p-6 lg:col-span-7">
            <div
              className={`relative flex items-center justify-center overflow-hidden rounded-2xl border border-[#EED3DD] bg-white shadow-md ${
                format === 'story' ? 'aspect-[9/16] max-h-[64vh]' : 'aspect-square w-full max-w-[440px]'
              }`}
            >
              {flyerUrl ? (
                <img
                  src={flyerUrl}
                  alt={`Generated promotional flyer for ${product.name}`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="p-8 text-center text-xs font-medium text-[#6E5660]">
                  {generating ? 'Rendering high-res flyer...' : 'Preparing flyer preview...'}
                </div>
              )}
              {generating && flyerUrl && (
                <div className="absolute right-3 bottom-3 rounded-lg bg-[#1E1318]/80 px-2.5 py-1 text-[11px] font-medium text-white">
                  Updating...
                </div>
              )}
            </div>
          </div>

          {/* Flyer Controls & Actions */}
          <div className="flex flex-col justify-between gap-5 p-5 sm:p-6 lg:col-span-5">
            <div className="space-y-5">
              <div>
                <span className="mb-2 block text-xs font-semibold text-[#1E1318]">
                  Flyer Format
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormat('square')}
                    className={`h-10 cursor-pointer rounded-xl border text-xs font-semibold transition-colors ${
                      format === 'square'
                        ? 'border-[#BE185D] bg-[#FCEEF3] text-[#9D174D]'
                        : 'border-[#E7CDD7] bg-white text-[#422E37] hover:border-[#BE185D]'
                    }`}
                  >
                    Square Post (1:1)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormat('story')}
                    className={`h-10 cursor-pointer rounded-xl border text-xs font-semibold transition-colors ${
                      format === 'story'
                        ? 'border-[#BE185D] bg-[#FCEEF3] text-[#9D174D]'
                        : 'border-[#E7CDD7] bg-white text-[#422E37] hover:border-[#BE185D]'
                    }`}
                  >
                    WhatsApp Status (9:16)
                  </button>
                </div>
              </div>

              <div>
                <span className="mb-2 block text-xs font-semibold text-[#1E1318]">
                  Flyer Theme
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {THEME_LABELS.map((item) => {
                    const active = theme === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTheme(item.id)}
                        className={`flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[#BE185D] bg-[#FCEEF3] text-[#9D174D]'
                            : 'border-[#E7CDD7] bg-white text-[#422E37] hover:border-[#BE185D]'
                        }`}
                      >
                        <span className={`h-3 w-3 rounded-full border ${item.swatch}`} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="flyer-headline-tag"
                  className="mb-1.5 block text-xs font-semibold text-[#1E1318]"
                >
                  Promo Badge Text
                </label>
                <input
                  id="flyer-headline-tag"
                  type="text"
                  maxLength={24}
                  value={headlineTag}
                  onChange={(e) => setHeadlineTag(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E7CDD7] bg-[#FFF9FB] px-3 text-xs font-semibold tracking-wide text-[#1E1318] uppercase focus:border-[#BE185D] focus:bg-white focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {HEADLINE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setHeadlineTag(preset)}
                      className="cursor-pointer rounded-lg border border-[#F0D5DF] bg-[#FFF9FB] px-2 py-1 text-[10px] font-semibold text-[#6E5660] hover:border-[#BE185D] hover:text-[#BE185D]"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#F0D5DF] bg-[#FFF9FB] p-3.5 text-xs text-[#5E4852]">
                <div className="font-semibold text-[#1E1318]">Included on this flyer</div>
                <ul className="mt-1.5 space-y-1">
                  <li>· Official price: {formatKsh(product.price)}</li>
                  <li>· US sizes in stock &amp; M-Pesa notice</li>
                  <li>· {shopLocation} &amp; {contactPhone}</li>
                </ul>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#F3E3EA] pt-4">
              <button
                type="button"
                disabled={!flyerUrl || generating}
                onClick={handleDownload}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#BE185D] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#9D174D] disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                Download Flyer PNG
              </button>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E7CDD7] bg-white px-3 text-xs font-semibold text-[#1E1318] transition-colors hover:border-[#BE185D] hover:bg-[#FFF5F8]"
                >
                  {copiedCaption ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#BE185D]" />
                      Caption Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Caption
                    </>
                  )}
                </button>

                {shareSupported ? (
                  <button
                    type="button"
                    disabled={!flyerUrl}
                    onClick={handleNativeShare}
                    className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#1E1318] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#332029] disabled:opacity-60"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share Image
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl bg-[#1E1318] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#332029]"
                  >
                    Done
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
