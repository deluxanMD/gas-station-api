export interface FuelDip {
  id: number;
  // YYYY-MM-DD: the business day the record belongs to.
  businessDate: string;
  userId: number;
  // ISO 8601 instant of the reading.
  dipAt: string;
  regularTcVolume: number;
  regularUllage90: number;
  premiumTcVolume: number;
  premiumUllage90: number;
  dieselTcVolume: number;
  dieselUllage90: number;
}

export interface FuelDipRow {
  id: number;
  business_date: string;
  user_id: number;
  dip_at: Date;
  tc_volume_regular: number;
  ullage_90_regular: number;
  tc_volume_premium: number;
  ullage_90_premium: number;
  tc_volume_diesel: number;
  ullage_90_diesel: number;
}
