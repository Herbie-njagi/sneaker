import { useEffect } from 'react';
import { Check, MessageCircle, Ruler, X } from 'lucide-react';
import { SIZES, formatKsh, type SneakerProduct } from '../data/products';
import { buildWhatsAppHref } from '../lib/siteContentService';
import { SneakerVisual } from './SneakerVisual';

interface ProductModalProps {
  product: SneakerProduct | null;
  selectedSize: number;
  contactPhone?: string;
  onSelectSize: (size: number) => void;
  onAddToCart: (product: SneakerProduct, size: number) => void;
  onClose: () => void;
}

export function ProductModal({
  product,
  selectedSize,
  contactPhone = '0711 419729',
  onSelectSize,
  onAddToCart,
  onClose,
}: ProductModalProps) {
  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const activeSizeMeta = SIZES.find((s) => s.us === selectedSize) ?? SIZES[2];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-product-title"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close product details"
        className="hf-animate-fade absolute inset-0 bg-[#1E1318]/50 backdrop-blur-[2px]"
      />

      <div className="hf-animate-modal relative z-10 grid w-full max-w-3xl overflow-hidden rounded-2xl border border-[#F0D5DF] bg-white shadow-2xl md:grid-cols-12">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 z-20 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#EED3DD] bg-white/90 text-[#1E1318] transition-colors duration-150 hover:bg-[#FCEEF3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="md:col-span-6">
          <SneakerVisual product={product} className="aspect-[4/3] h-full w-full" hoverZoom={false} />
        </div>

        <div className="flex flex-col justify-between gap-6 p-6 sm:p-8 md:col-span-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-medium tracking-wider text-[#8C5A6E] uppercase">
              <span>{product.category}</span>
              {product.isNew && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#BE185D]">Just Landed</span>
                </>
              )}
            </div>

            <div className="flex items-baseline justify-between gap-4">
              <h2
                id="modal-product-title"
                className="text-2xl font-bold tracking-tight text-[#1E1318]"
              >
                {product.name}
              </h2>
              <span className="shrink-0 text-lg font-semibold text-[#1E1318] tabular-nums">
                {formatKsh(product.price)}
              </span>
            </div>

            <p className="text-sm text-[#6E5660]">{product.colorway}</p>
            <p className="text-sm leading-relaxed text-[#422E37]">{product.description}</p>

            <div className="space-y-1.5 border-t border-[#F3E3EA] pt-4 text-xs text-[#6E5660]">
              <div>
                <span className="font-semibold text-[#1E1318]">What it’s made of:</span>{' '}
                {product.materials}
              </div>
              <div>
                <span className="font-semibold text-[#1E1318]">How it fits:</span> {product.fitNote}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1E1318]">Pick your US size</span>
                <span className="inline-flex items-center gap-1 text-[#6E5660] tabular-nums">
                  <Ruler className="h-3.5 w-3.5 text-[#BE185D]" />
                  EU {activeSizeMeta.eu} · {activeSizeMeta.cm} cm
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {SIZES.map((s) => {
                  const active = s.us === selectedSize;
                  return (
                    <button
                      key={s.us}
                      type="button"
                      onClick={() => onSelectSize(s.us)}
                      aria-pressed={active}
                      className={`h-11 cursor-pointer rounded-xl border text-sm font-semibold tabular-nums transition-all duration-150 hf-ease focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] ${
                        active
                          ? 'border-[#1E1318] bg-[#1E1318] text-white shadow-sm'
                          : 'border-[#E7CDD7] bg-white text-[#1E1318] hover:border-[#BE185D] hover:bg-[#FFF5F8]'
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
              onClick={() => {
                onAddToCart(product, selectedSize);
                onClose();
              }}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#BE185D] px-6 text-sm font-semibold text-white transition-all duration-150 hf-ease hover:bg-[#9D174D] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D]"
            >
              <Check className="h-4 w-4" />
              Add US {selectedSize} to Bag — {formatKsh(product.price)}
            </button>

            <a
              href={buildWhatsAppHref(
                contactPhone,
                `Hi HavenFits254! Is the ${product.name} available in US ${selectedSize}?`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#EED3DD] bg-[#FFF9FB] px-4 text-xs font-semibold text-[#422E37] transition-colors duration-150 hover:border-[#BE185D] hover:bg-[#FCEEF3] hover:text-[#9D174D]"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[#BE185D]" />
              Ask about this pair on WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
