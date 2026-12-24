import { z } from 'zod';
import { businessDate } from '@/schemas/businessDate.schema';
import { LOTTO_AMOUNT_FIELDS, LottoSlipType } from '@/constants/lottoReport.constants';
import type { LottoAmountField } from '@/types/lottoReport.types';

// Whole cents; a blank cell on the form arrives as 0.
const cents = z.number().int().default(0);

const amounts = z.object(
  Object.fromEntries(LOTTO_AMOUNT_FIELDS.map(({ field }) => [field, cents])) as Record<
    LottoAmountField,
    typeof cents
  >,
);

const slip = z.object({
  slipType: z.nativeEnum(LottoSlipType),
  reportDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .nullable()
    .default(null),
  reportTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:mm')
    .nullable()
    .default(null),
  amounts,
});

export const createLottoReportSchema = z
  .object({
    businessDate,
    userId: z.number().int().positive(),
    slips: z.array(slip),
  })
  .superRefine((input, ctx) => {
    const issue = (message: string): void =>
      ctx.addIssue({ code: 'custom', path: ['slips'], message });
    const ofType = (type: LottoSlipType) => input.slips.filter((s) => s.slipType === type);

    for (const type of [LottoSlipType.PreviousDay, LottoSlipType.DayEnd]) {
      if (ofType(type).length !== 1) issue(`Slips must include ${type} exactly once`);
    }
    if (ofType(LottoSlipType.Yesterday).length > 1) {
      issue(`Slips must include ${LottoSlipType.Yesterday} at most once`);
    }
    const fullDays = ofType(LottoSlipType.FullDay).map((s) => s.reportDate);
    if (
      fullDays.length > 1 &&
      (fullDays.includes(null) || new Set(fullDays).size !== fullDays.length)
    ) {
      issue(`Each ${LottoSlipType.FullDay} slip needs its own report date`);
    }
  });

export type CreateLottoReportInput = z.infer<typeof createLottoReportSchema>;
