import { useEffect, useRef, useState, type FormEvent, type TouchEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import {
  FREE_SHIPPING_THRESHOLD,
  PRODUCTS,
  STANDARD_DELIVERY_FEE,
  formatKsh,
  type SneakerProduct,
} from '../data/products';
import { buildWhatsAppHref } from '../lib/siteContentService';
import { createOrder } from '../lib/orderService';
import { SneakerVisual } from './SneakerVisual';

export interface CartItem {
  id: string;
  size: number;
  qty: number;
}

interface CartDrawerProps {
  open: boolean;
  cart: CartItem[];
  products: SneakerProduct[];
  contactPhone?: string;
  onClose: () => void;
  onChangeQty: (id: string, size: number, delta: number) => void;
  onRemoveLine: (id: string, size: number) => void;
  onClearCart: () => void;
}

type DrawerStep = 'bag' | 'checkout' | 'confirmed';

export function CartDrawer({
  open,
  cart,
  products,
  contactPhone = '0711 419729',
  onClose,
  onChangeQty,
  onRemoveLine,
  onClearCart,
}: CartDrawerProps) {
  const [step, setStep] = useState<DrawerStep>('bag');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'M-Pesa' | 'Card'>('M-Pesa');
  const [orderNumber, setOrderNumber] = useState('');
  const [orderTotal, setOrderTotal] = useState(0);
  const [orderCount, setOrderCount] = useState(0);
  const [confirmedWhatsappMessage, setConfirmedWhatsappMessage] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [hasEntered, setHasEntered] = useState(false);

  const touchStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    axis: 'horizontal' | 'vertical' | null;
  } | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setDragOffset(0);
      setIsDragging(false);
      setIsClosing(false);
      setHasEntered(false);
      touchStartRef.current = null;
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      if (step === 'confirmed') {
        setStep('bag');
      }
    }
  }, [open, step]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  if (!open) return null;

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (isClosing || e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('input, textarea, select')) return;

    const touch = e.touches[0];
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
      axis: null,
    };
  };

  const handleTouchMove = (e: TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    if (!start || isClosing || e.touches.length !== 1) return;

    const touch = e.touches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;

    if (start.axis === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.15 && dx > 0) {
        start.axis = 'horizontal';
        setIsDragging(true);
      } else {
        start.axis = 'vertical';
        return;
      }
    }

    if (start.axis === 'horizontal') {
      setDragOffset(Math.max(0, dx));
    }
  };

  const finishSwipe = () => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.axis !== 'horizontal') {
      setIsDragging(false);
      return;
    }

    const elapsed = Math.max(1, Date.now() - start.time);
    const velocity = dragOffset / elapsed;
    const shouldDismiss = dragOffset > 96 || (dragOffset > 36 && velocity > 0.45);

    setIsDragging(false);

    if (shouldDismiss) {
      setIsClosing(true);
      setDragOffset(typeof window !== 'undefined' ? Math.max(440, window.innerWidth) : 440);
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        onClose();
      }, 190);
    } else {
      setDragOffset(0);
    }
  };

  const detailedLines = cart
    .map((item) => {
      const product =
        products.find((p) => p.id === item.id) ??
        PRODUCTS.find((p) => p.id === item.id);
      return product ? { ...item, product } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const subtotal = detailedLines.reduce((sum, l) => sum + l.product.price * l.qty, 0);
  const totalCount = detailedLines.reduce((sum, l) => sum + l.qty, 0);
  const shippingFee =
    subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : STANDARD_DELIVERY_FEE;
  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCheckoutError('');

    if (customerName.trim().length < 2) {
      setCheckoutError('Please enter your name so our rider knows who to ask for.');
      return;
    }
    if (phone.trim().length < 6) {
      setCheckoutError('Please enter a valid Safaricom or phone number.');
      return;
    }
    if (address.trim().length < 3) {
      setCheckoutError('Please enter your delivery estate, building, or drop-off point.');
      return;
    }

    setSubmittingOrder(true);
    try {
      const orderItems = detailedLines.map((l) => ({
        productId: l.product.id,
        name: l.product.name,
        size: l.size,
        qty: l.qty,
        price: l.product.price,
      }));

      const created = await createOrder({
        customerName,
        phone,
        address,
        deliveryNote,
        paymentMethod,
        items: orderItems,
        subtotal,
        shippingFee,
      });

      const itemLines = orderItems.map(
        (item) => `• ${item.qty}x ${item.name} (US ${item.size}) — ${formatKsh(item.price * item.qty)}`
      );
      const slip = [
        `Hi HavenFits254! New order ${created.orderNumber}:`,
        `Name: ${customerName.trim()}`,
        `Phone: ${phone.trim()}`,
        `Delivery: ${address.trim()}`,
        deliveryNote.trim() ? `Note: ${deliveryNote.trim()}` : null,
        `Payment: ${paymentMethod}`,
        '',
        ...itemLines,
        `Delivery: ${shippingFee === 0 ? 'Free' : formatKsh(shippingFee)}`,
        `Total: ${formatKsh(created.total)}`,
      ]
        .filter((line): line is string => line !== null)
        .join('\n');

      // Fire-and-forget server notification (Email + WhatsApp Cloud API when configured)
      void fetch('/api/notify-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: created.orderNumber,
          customerName: customerName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          deliveryNote: deliveryNote.trim(),
          paymentMethod,
          items: orderItems.map(({ name, size, qty, price }) => ({
            name,
            size,
            qty,
            price,
          })),
          subtotal,
          shippingFee,
          total: created.total,
        }),
      }).catch(() => undefined);

      setConfirmedWhatsappMessage(slip);
      setOrderNumber(created.orderNumber);
      setOrderTotal(created.total);
      setOrderCount(totalCount);
      onClearCart();
      setStep('confirmed');
    } catch {
      setCheckoutError(
        'We could not submit your order right now. Please try again or reach us directly on WhatsApp.'
      );
    } finally {
      setSubmittingOrder(false);
    }
  };

  const backdropOpacity =
    dragOffset > 0 ? Math.max(0, 1 - dragOffset / 320) : 1;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close shopping bag"
        style={{
          opacity: backdropOpacity,
          transition: isDragging ? 'none' : 'opacity 200ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className={`${
          !hasEntered && dragOffset === 0 ? 'hf-animate-fade' : ''
        } absolute inset-0 cursor-pointer bg-[#1E1318]/45 backdrop-blur-[2px]`}
      />

      <aside
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={finishSwipe}
        onTouchCancel={finishSwipe}
        onAnimationEnd={() => setHasEntered(true)}
        style={{
          transform: dragOffset > 0 ? `translateX(${dragOffset}px)` : undefined,
          transition: isDragging
            ? 'none'
            : 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)',
          touchAction: 'pan-y',
        }}
        className={`${
          !hasEntered && !isDragging && !isClosing && dragOffset === 0 ? 'hf-animate-drawer' : ''
        } relative z-10 flex h-full w-full max-w-[440px] flex-col bg-white shadow-2xl`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1.5 z-20 h-10 w-1 -translate-y-1/2 rounded-full bg-[#E7CDD7] md:hidden"
        />
        <div className="flex items-center justify-between border-b border-[#F3E3EA] px-6 py-4">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('bag')}
                aria-label="Back to bag"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#EED3DD] text-[#1E1318] transition-colors hover:bg-[#FFF5F8]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h2 className="text-xl font-bold tracking-tight text-[#1E1318]">
              {step === 'bag' && `Your Bag (${totalCount})`}
              {step === 'checkout' && 'Where should we deliver?'}
              {step === 'confirmed' && 'You’re All Set'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#EED3DD] text-[#1E1318] transition-colors duration-150 hover:bg-[#FFF5F8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {step === 'bag' && (
          <>
            {detailedLines.length > 0 && (
              <div className="border-b border-[#F3E3EA] bg-[#FFF8FA] px-6 py-3">
                <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#422E37]">
                  <span>
                    {remainingForFree === 0
                      ? 'You’ve unlocked free Nairobi rider delivery'
                      : `Add ${formatKsh(remainingForFree)} more for free Nairobi delivery`}
                  </span>
                  <span className="tabular-nums text-[#BE185D]">{progressPct}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F3DCE5]">
                  <div
                    className="h-full rounded-full bg-[#BE185D] transition-all duration-300 hf-ease"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-2">
              {detailedLines.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FCEEF3] text-[#BE185D]">
                    <ShoppingBag className="h-6 w-6" />
                  </div>
                  <p className="text-base font-semibold text-[#1E1318]">Your bag is empty</p>
                  <p className="mt-1 max-w-xs text-sm text-[#6E5660]">
                    Pick any pair you like and choose your US size to get started.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-6 inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-[#1E1318] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#332029]"
                  >
                    Back to Sneakers
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#F5E7ED]">
                  {detailedLines.map((line) => (
                    <div key={`${line.id}-${line.size}`} className="flex gap-4 py-5">
                      <SneakerVisual
                        product={line.product}
                        className="h-20 w-24 shrink-0 rounded-xl"
                        hoverZoom={false}
                      />
                      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-[#1E1318]">
                              {line.product.name}
                            </div>
                            <div className="text-xs text-[#6E5660]">
                              US {line.size} · {line.product.category}
                            </div>
                          </div>
                          <div className="shrink-0 text-sm font-semibold text-[#1E1318] tabular-nums">
                            {formatKsh(line.product.price * line.qty)}
                          </div>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="inline-flex items-center rounded-xl border border-[#EED3DD] bg-[#FFF9FB]">
                            <button
                              type="button"
                              onClick={() => onChangeQty(line.id, line.size, -1)}
                              aria-label={`Decrease ${line.product.name} quantity`}
                              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-[#1E1318] transition-colors hover:text-[#BE185D]"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-[28px] text-center text-sm font-semibold text-[#1E1318] tabular-nums">
                              {line.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => onChangeQty(line.id, line.size, 1)}
                              aria-label={`Increase ${line.product.name} quantity`}
                              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-[#1E1318] transition-colors hover:text-[#BE185D]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveLine(line.id, line.size)}
                            aria-label={`Remove ${line.product.name}`}
                            className="inline-flex h-10 cursor-pointer items-center gap-1 px-2 text-xs font-medium text-[#6E5660] transition-colors hover:text-[#BE185D]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {detailedLines.length > 0 && (
              <div className="space-y-3 border-t border-[#F3E3EA] bg-[#FFF9FB] px-6 py-5">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#6E5660]">
                    <span>Subtotal</span>
                    <span className="font-medium text-[#1E1318] tabular-nums">
                      {formatKsh(subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#6E5660]">
                    <span>Nairobi Rider</span>
                    <span className="font-medium text-[#1E1318] tabular-nums">
                      {shippingFee === 0 ? 'Free' : formatKsh(shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#EED3DD] pt-2 text-base font-bold text-[#1E1318]">
                    <span>Total</span>
                    <span className="tabular-nums">{formatKsh(subtotal + shippingFee)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-[#BE185D] px-6 text-sm font-semibold text-white transition-all duration-150 hf-ease hover:bg-[#9D174D] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D]"
                >
                  Continue to Checkout
                </button>

                <a
                  href={buildWhatsAppHref(
                    contactPhone,
                    `Hi HavenFits254! I'd like to order: ${detailedLines
                      .map((l) => `${l.qty}x ${l.product.name} (US ${l.size})`)
                      .join(', ')}. Total: ${formatKsh(subtotal + shippingFee)}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#EED3DD] bg-white px-4 text-xs font-semibold text-[#422E37] transition-colors duration-150 hover:border-[#BE185D] hover:bg-[#FCEEF3] hover:text-[#9D174D]"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[#BE185D]" />
                  Or order directly on WhatsApp
                </a>
              </div>
            )}
          </>
        )}

        {step === 'checkout' && (
          <form
            onSubmit={handleCheckoutSubmit}
            className="hf-animate-fade flex flex-1 flex-col justify-between overflow-y-auto p-6"
          >
            <div className="space-y-4">
              {checkoutError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                  {checkoutError}
                </div>
              )}
              <div>
                <label htmlFor="hf-name" className="mb-1.5 block text-xs font-semibold text-[#1E1318]">
                  Your Name
                </label>
                <input
                  id="hf-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Wanjiku Mwangi"
                  className="h-11 w-full rounded-xl border border-[#E7CDD7] bg-white px-3.5 text-sm text-[#1E1318] placeholder:text-[#A38A94] focus:border-[#BE185D] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="hf-phone" className="mb-1.5 block text-xs font-semibold text-[#1E1318]">
                  Safaricom / Phone Number
                </label>
                <input
                  id="hf-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0712 345 254"
                  className="h-11 w-full rounded-xl border border-[#E7CDD7] bg-white px-3.5 text-sm text-[#1E1318] placeholder:text-[#A38A94] focus:border-[#BE185D] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="hf-address" className="mb-1.5 block text-xs font-semibold text-[#1E1318]">
                  Estate / Building / Drop-off Point
                </label>
                <input
                  id="hf-address"
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Kilimani, Nairobi — Argwings Kodhek Rd"
                  className="h-11 w-full rounded-xl border border-[#E7CDD7] bg-white px-3.5 text-sm text-[#1E1318] placeholder:text-[#A38A94] focus:border-[#BE185D] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="hf-note" className="mb-1.5 block text-xs font-semibold text-[#1E1318]">
                  Note for the rider (optional)
                </label>
                <input
                  id="hf-note"
                  type="text"
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder="Call me at the gate, or leave at reception"
                  className="h-11 w-full rounded-xl border border-[#E7CDD7] bg-white px-3.5 text-sm text-[#1E1318] placeholder:text-[#A38A94] focus:border-[#BE185D] focus:outline-none"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-[#1E1318]">
                  How would you like to pay?
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['M-Pesa', 'Card'] as const).map((method) => {
                    const active = paymentMethod === method;
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        aria-pressed={active}
                        className={`h-11 cursor-pointer rounded-xl border text-sm font-semibold transition-all duration-150 ${
                          active
                            ? 'border-[#BE185D] bg-[#FCEEF3] text-[#9D174D]'
                            : 'border-[#E7CDD7] bg-white text-[#1E1318] hover:border-[#BE185D]'
                        }`}
                      >
                        {method}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-3 border-t border-[#F3E3EA] pt-4">
              <div className="flex justify-between text-sm font-bold text-[#1E1318]">
                <span>Total ({totalCount} {totalCount === 1 ? 'pair' : 'pairs'})</span>
                <span className="tabular-nums">{formatKsh(subtotal + shippingFee)}</span>
              </div>
              <button
                type="submit"
                disabled={submittingOrder}
                className="inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-[#BE185D] px-6 text-sm font-semibold text-white transition-all duration-150 hf-ease hover:bg-[#9D174D] active:scale-[0.99] disabled:opacity-60"
              >
                {submittingOrder ? 'Placing Order...' : `Confirm Order via ${paymentMethod}`}
              </button>
            </div>
          </form>
        )}

        {step === 'confirmed' && (
          <div className="hf-animate-fade flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#FCEEF3] text-[#BE185D]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="text-xl font-bold text-[#1E1318]">
              Order {orderNumber} Received
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#6E5660]">
              Asante, {customerName || 'friend'}. We’re packing your {orderCount}{' '}
              {orderCount === 1 ? 'pair' : 'pairs'} now and our rider will call you on {phone}{' '}
              before heading to {address || 'your location'}.
            </p>
            <div className="mt-6 w-full space-y-2 rounded-2xl border border-[#F0D5DF] bg-[#FFF8FA] p-4 text-left text-xs text-[#422E37]">
              <div className="flex justify-between">
                <span className="text-[#6E5660]">Payment</span>
                <span className="font-semibold text-[#1E1318]">{paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E5660]">Phone</span>
                <span className="font-semibold text-[#1E1318]">{phone}</span>
              </div>
              {deliveryNote.trim() && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#6E5660]">Note</span>
                  <span className="truncate font-medium text-[#1E1318]">{deliveryNote}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#EED3DD] pt-2 text-sm font-bold text-[#1E1318]">
                <span>Amount</span>
                <span className="tabular-nums">{formatKsh(orderTotal)}</span>
              </div>
            </div>
            <div className="mt-6 flex w-full flex-col gap-2.5">
              <a
                href={buildWhatsAppHref(
                  contactPhone,
                  confirmedWhatsappMessage ||
                    `Hi HavenFits254! I just placed order ${orderNumber} (${formatKsh(orderTotal)}) via ${paymentMethod}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#BE185D] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#9D174D]"
              >
                <MessageCircle className="h-4 w-4" />
                Send Order to Business WhatsApp
              </a>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-[#1E1318] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#332029]"
              >
                Keep Browsing
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
