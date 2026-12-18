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
