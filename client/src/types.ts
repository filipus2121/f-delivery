export type Role = 'customer' | 'courier' | 'company' | 'admin';

export interface User {
  id: string;
  login: string;
  role: Role;
  name: string;
  phone?: string | null;
  discord?: string | null;
  blocked?: boolean;
  cardDetails?: Record<string, string> | null;
  createdAt?: string;
  balance?: number;
}

export interface Store {
  id: string;
  name: string;
  description: string;
  logo: string;
  cover: string;
  category: string;
  open: boolean;
  openTime: string;
  closeTime: string;
  rating: number;
  deliveryMinutes: number;
  deliveryFee: number;
  deliveryFeeBase: number;
  companyName?: string;
  productsCount?: number;
  sampleProducts?: string[];
  products?: Product[];
  autoPilot?: boolean;
  _count?: { products: number; orders: number };
}

export interface Product {
  id: string;
  storeId: string;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
  available: boolean;
  sort: number;
}

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  qty: number;
  image: string;
  productId?: string | null;
}

export interface OrderEvent {
  id: string;
  status: string;
  statusLabel?: string;
  note?: string | null;
  by?: string;
  byRole?: string;
  createdAt: string;
}

export interface Order {
  id: string;
  number: number;
  storeId: string;
  status: string;
  statusLabel?: string;
  address: string;
  comment: string;
  phone?: string | null;
  paymentMethod: 'frp' | 'cash' | 'card';
  currency: string;
  itemsTotal: number;
  deliveryFee: number;
  total: number;
  courierEarning?: number;
  companyEarning?: number;
  paymentConfirmed?: boolean;
  cancelReason?: string | null;
  searchDeadline?: string | null;
  createdAt: string;
  deliveredAt?: string | null;
  origin?: string;
  items: OrderItem[];
  store: { id: string; name: string; logo: string; cover?: string; category?: string; deliveryFee?: number; deliveryFeeBase?: number; company?: { id: string; name: string } };
  customer?: { id: string; name: string; phone?: string | null } | null;
  courier?: { id: string; name: string; phone?: string | null; cardDetails?: Record<string, string> | null } | null;
  events: OrderEvent[];
  review?: Review | null;
  showCard?: boolean;
}

export interface Review {
  id: string;
  storeRating: number;
  courierRating: number;
  comment: string;
}

export interface WalletTx {
  id: string;
  amount: number;
  balanceAfter: number;
  type: string;
  comment?: string | null;
  orderId?: string | null;
  createdAt: string;
}

export interface RequestRow {
  id: string;
  amount: number;
  discord: string;
  status: string;
  reason?: string | null;
  createdAt: string;
  user?: { id: string; name: string; login: string; role: string; discord?: string | null };
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  kind: string;
  link?: string | null;
  read: boolean;
  createdAt: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  address: string;
}
