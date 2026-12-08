import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export type OrderStatus = 'new' | 'confirmed' | 'out_for_delivery' | 'delivered' | 'cancelled';

export interface OrderItem {
  productId: string;
  name: string;
  size: number;
  qty: number;
  price: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  address: string;
  deliveryNote: string;
  paymentMethod: 'M-Pesa' | 'Card';
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  createdAtMs: number;
}

export interface CreateOrderInput {
  customerName: string;
  phone: string;
  address: string;
  deliveryNote: string;
  paymentMethod: 'M-Pesa' | 'Card';
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'New Order',
  confirmed: 'Confirmed',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

function sanitizeOrderItems(items: OrderItem[]): OrderItem[] {
  return items.slice(0, 20).map((item) => ({
    productId: String(item.productId || 'item').slice(0, 64),
    name: String(item.name || 'Sneaker').trim().slice(0, 80) || 'Sneaker',
    size: Math.min(20, Math.max(1, Number(item.size) || 9)),
    qty: Math.min(50, Math.max(1, Math.round(Number(item.qty) || 1))),
    price: Math.min(500000, Math.max(500, Math.round(Number(item.price) || 500))),
  }));
}

export async function createOrder(input: CreateOrderInput): Promise<{
  id: string;
  orderNumber: string;
  total: number;
}> {
  const randomDigits = String(Math.floor(1000 + Math.random() * 9000));
  const orderNumber = `HF-${randomDigits}`;
  const suffix = Math.random().toString(36).slice(2, 6);
  const orderId = `order-${Date.now()}-${suffix}`;
  const path = `orders/${orderId}`;

  const cleanItems = sanitizeOrderItems(input.items);
  if (cleanItems.length === 0) {
    throw new Error('Your shopping bag is empty.');
  }

  const subtotal = Math.min(5000000, Math.max(500, Math.round(input.subtotal)));
  const shippingFee = Math.min(50000, Math.max(0, Math.round(input.shippingFee)));
  const total = Math.min(5050000, Math.max(500, subtotal + shippingFee));

  const payload = {
    id: orderId,
    orderNumber,
    customerName: input.customerName.trim().slice(0, 80),
    phone: input.phone.trim().slice(0, 32),
    address: input.address.trim().slice(0, 180),
    deliveryNote: input.deliveryNote.trim().slice(0, 200),
    paymentMethod: input.paymentMethod,
    status: 'new' as OrderStatus,
    items: cleanItems,
    subtotal,
    shippingFee,
    total,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'orders', orderId), payload);
    return { id: orderId, orderNumber, total };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function mapDocToOrder(id: string, data: DocumentData): OrderRecord {
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const createdAtVal = data.createdAt;
  const createdAtMs =
    createdAtVal && typeof createdAtVal.toMillis === 'function'
      ? createdAtVal.toMillis()
      : Date.now();

  return {
    id,
    orderNumber: String(data.orderNumber ?? id),
    customerName: String(data.customerName ?? ''),
    phone: String(data.phone ?? ''),
    address: String(data.address ?? ''),
    deliveryNote: String(data.deliveryNote ?? ''),
    paymentMethod: data.paymentMethod === 'Card' ? 'Card' : 'M-Pesa',
    status: (data.status as OrderStatus) ?? 'new',
    items: rawItems.map((it: Record<string, unknown>) => ({
      productId: String(it.productId ?? ''),
      name: String(it.name ?? ''),
      size: Number(it.size ?? 9),
      qty: Number(it.qty ?? 1),
      price: Number(it.price ?? 0),
    })),
    subtotal: Number(data.subtotal ?? 0),
    shippingFee: Number(data.shippingFee ?? 0),
    total: Number(data.total ?? 0),
    createdAtMs,
  };
}

export async function fetchOrdersForAdmin(): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), limit(100));
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((d) => mapDocToOrder(d.id, d.data()))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
