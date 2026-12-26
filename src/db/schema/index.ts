import {
  fuelRekeyToShift,
  fuelShiftIndex,
  fuelTable,
  fuelTotalSalesColumn,
} from '@/db/schema/fuel';
import {
  fuelDeliveryBolIndex,
  fuelDeliveryRekey,
  fuelDeliveryTable,
} from '@/db/schema/fuelDelivery';
import {
  fuelDipDayIndex,
  fuelDipRekey,
  fuelDipSpotColumn,
  fuelDipSpotIndex,
  fuelDipTable,
} from '@/db/schema/fuelDip';
import {
  fuelDeliverySiteColumn,
  fuelDipSiteColumn,
  shiftSiteColumn,
  siteSeed,
  siteTable,
  siteTankTable,
} from '@/db/schema/site';
import {
  adjustmentTable,
  dipRequestTable,
  driverTable,
  equipmentOutageTable,
  loadCompartmentTable,
  loadTable,
  trailerTable,
  tripTable,
  truckTable,
} from '@/db/schema/dispatch';
import { payoutsShiftIndex, payoutsTable } from '@/db/schema/payouts';
import { creditTotalsShiftIndex, creditTotalsTable } from '@/db/schema/creditTotals';
import {
  dailySummaryReportShiftIndex,
  dailySummaryReportTable,
} from '@/db/schema/dailySummaryReport';
import {
  lottoReconciliationDayIndex,
  lottoReconciliationRekey,
  lottoReconciliationTable,
} from '@/db/schema/lottoReconciliation';
import {
  lottoReportDayIndex,
  lottoReportRekey,
  lottoReportSlipDayIndex,
  lottoReportSlipIndex,
  lottoReportSlipTable,
  lottoReportSlipTypeIndexDrop,
  lottoReportTable,
} from '@/db/schema/lottoReport';
import {
  scratchTicketLineReportIndex,
  scratchTicketLineTable,
  scratchTicketReportShiftIndex,
  scratchTicketReportTable,
} from '@/db/schema/scratchTicket';
import { rolesSeed, rolesTable } from '@/db/schema/roles';
import { idempotencyKeyCreatedIndex, idempotencyKeyTable } from '@/db/schema/idempotency';
import {
  shiftAssignedTillColumn,
  shiftClientIdColumn,
  shiftClientIdIndex,
  shiftOpenIndex,
  shiftTable,
  shiftTillColumns,
  shiftTillSlotIndexDrop,
} from '@/db/schema/shifts';
import {
  shiftAssignmentDropWithoutTill,
  shiftAssignmentTable,
  shiftAssignmentTillColumn,
  shiftAssignmentTillRequired,
  shiftAssignmentTillSlotIndex,
} from '@/db/schema/shiftAssignments';
import { refreshTokenExpiresIndex, refreshTokenTable } from '@/db/schema/refreshToken';
import { shiftSignOffTable } from '@/db/schema/shiftApproval';
import { tillTable } from '@/db/schema/till';
import { usersTable } from '@/db/schema/users';

// Order matters: list parent tables before tables that reference them, seeds after their table.
export const schema: readonly string[] = [
  rolesTable,
  rolesSeed,
  usersTable,
  refreshTokenTable,
  refreshTokenExpiresIndex,
  siteTable,
  siteSeed,
  siteTankTable,
  shiftTable,
  shiftSiteColumn,
  shiftOpenIndex,
  shiftClientIdColumn,
  shiftClientIdIndex,
  shiftTillColumns,
  shiftTillSlotIndexDrop,
  shiftAssignedTillColumn,
  shiftAssignmentTable,
  shiftAssignmentTillColumn,
  shiftAssignmentDropWithoutTill,
  shiftAssignmentTillRequired,
  shiftAssignmentTillSlotIndex,
  shiftSignOffTable,
  tillTable,
  creditTotalsTable,
  creditTotalsShiftIndex,
  dailySummaryReportTable,
  dailySummaryReportShiftIndex,
  payoutsTable,
  payoutsShiftIndex,
  fuelTable,
  fuelRekeyToShift,
  fuelTotalSalesColumn,
  fuelShiftIndex,
  fuelDeliveryTable,
  fuelDeliveryRekey,
  fuelDeliverySiteColumn,
  fuelDeliveryBolIndex,
  fuelDipTable,
  fuelDipRekey,
  fuelDipSiteColumn,
  fuelDipSpotColumn,
  fuelDipDayIndex,
  fuelDipSpotIndex,
  scratchTicketReportTable,
  scratchTicketReportShiftIndex,
  scratchTicketLineTable,
  scratchTicketLineReportIndex,
  lottoReportTable,
  lottoReportRekey,
  lottoReportDayIndex,
  lottoReportSlipTable,
  lottoReportSlipTypeIndexDrop,
  lottoReportSlipIndex,
  lottoReportSlipDayIndex,
  lottoReconciliationTable,
  lottoReconciliationRekey,
  lottoReconciliationDayIndex,
  idempotencyKeyTable,
  idempotencyKeyCreatedIndex,
  driverTable,
  truckTable,
  trailerTable,
  equipmentOutageTable,
  tripTable,
  loadTable,
  loadCompartmentTable,
  adjustmentTable,
  dipRequestTable,
];
