export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'on_the_way'
  | 'delivered'
  | 'cancelled'
  | 'rejected';

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'بانتظار موافقة المتجر',
  accepted: 'تم قبول الطلب',
  preparing: 'قيد التحضير',
  ready: 'جاهز للاستلام',
  on_the_way: 'السائق بالطريق',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
  rejected: 'رفضه المتجر',
};

export const STATUS_STEPS: OrderStatus[] = [
  'pending',
  'accepted',
  'preparing',
  'ready',
  'on_the_way',
  'delivered',
];

export interface Category {
  id: string;
  name: string;
  sort: number;
  is_active: boolean;
}

export interface Store {
  id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  phone: string | null;
  delivery_fee: number;
  min_order: number;
  is_open: boolean;
  is_active: boolean;
  sort: number;
}

export interface Product {
  id: string;
  store_id: string;
  name: string;
  description: string | null;
  price: number;
  is_available: boolean;
  sort: number;
image_url?: string | null;

}export interface Address {
  id: string;
  lat: number;
  lng: number;
  details: string | null;
  source: 'gps' | 'manual';
  created_at: string;
}

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  qty: number;
}

export interface OrderEvent {
  id: string;
  status: string;
  created_at: string;
  note: string | null;
}

export interface Order {
  id: string;
  order_no: number;
  customer_id: string;
  store_id: string;
  driver_id: string | null;
  status: OrderStatus;
  customer_name: string;
  customer_phone: string;
  lat: number;
  lng: number;
  address_details: string | null;
  address_source: 'gps' | 'manual';
  items_total: number;
  delivery_fee: number;
  total: number;
  payment_status: 'unpaid' | 'paid';
  notes: string | null;
  cancel_reason: string | null;
  created_at: string;
  stores?: { name: string; phone: string | null } | null;
  order_items?: OrderItem[];
  order_events?: OrderEvent[];
}
