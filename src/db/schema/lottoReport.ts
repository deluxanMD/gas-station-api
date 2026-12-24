import { LOTTO_AMOUNT_FIELDS, LottoSlipType } from '@/constants/lottoReport.constants';
import { rekeyToBusinessDate } from '@/db/schema/businessDate';

const slipTypes = Object.values(LottoSlipType)
  .map((type) => `'${type}'`)
  .join(', ');

const amountColumns = LOTTO_AMOUNT_FIELDS.map(
  ({ column }) => `    ${column} INTEGER NOT NULL DEFAULT 0,`,
).join('\n');

// One report per business date.
export const lottoReportTable = `
  CREATE TABLE IF NOT EXISTS lotto_report (
    id         INTEGER     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    business_date DATE     NOT NULL,
    user_id    INTEGER     NOT NULL REFERENCES users (id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    updated_by VARCHAR(50)
  )
`;

export const lottoReportRekey = rekeyToBusinessDate('lotto_report');

// A repeated submission is rejected instead of duplicating the slips.
export const lottoReportDayIndex = `
  CREATE UNIQUE INDEX IF NOT EXISTS lotto_report_one_per_day
  ON lotto_report (business_date)
`;

// One row per slip column. Amounts are whole cents and may be negative (e.g. a
// net promotion); date and time are blank when that slip was not available.
export const lottoReportSlipTable = `
  CREATE TABLE IF NOT EXISTS lotto_report_slip (
    id          INTEGER     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    report_id   INTEGER     NOT NULL REFERENCES lotto_report (id),
    slip_type   VARCHAR(20) NOT NULL CHECK (slip_type IN (${slipTypes})),
    report_date DATE,
    report_time TIME,
${amountColumns}
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )
`;

// Replaced by the two indexes below, which let FULL_DAY repeat.
export const lottoReportSlipTypeIndexDrop = `
  DROP INDEX IF EXISTS lotto_report_slip_one_per_type
`;

export const lottoReportSlipIndex = `
  CREATE UNIQUE INDEX IF NOT EXISTS lotto_report_slip_one_per_single_type
  ON lotto_report_slip (report_id, slip_type)
  WHERE slip_type <> '${LottoSlipType.FullDay}'
`;

export const lottoReportSlipDayIndex = `
  CREATE UNIQUE INDEX IF NOT EXISTS lotto_report_slip_one_per_full_day
  ON lotto_report_slip (report_id, report_date)
  WHERE slip_type = '${LottoSlipType.FullDay}'
`;
