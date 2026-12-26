import type { ProductLitres } from '@/types/dispatch.types';

export interface FuelDelivery {
  id: number;
  // YYYY-MM-DD: the business day the record belongs to.
  businessDate: string;
  userId: number;
  // YYYY-MM-DD
  deliveryDate: string;
  bolNumber: string;
  reg: number;
  prem: number;
  diesel: number;
  total: number;
}

export interface FuelDeliveryRow {
  id: number;
  business_date: string;
  user_id: number;
  delivery_date: string;
  bol_number: string;
  reg: number;
  prem: number;
  diesel: number;
  total: number;
}

export interface SiteReceipt {
  siteId: number;
  deliveryDate: string;
  litres: ProductLitres;
}

export interface SiteReceiptRow {
  site_id: number;
  delivery_date: string;
  reg: number;
  prem: number;
  diesel: number;
}
