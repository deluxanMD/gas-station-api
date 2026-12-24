import { EquipmentType, FuelProduct, TripStatus } from '@/constants/dispatch.constants';

const quoted = (values: string[]): string => values.map((value) => `'${value}'`).join(', ');

export const driverTable = `
  CREATE TABLE IF NOT EXISTS driver (
    id         INTEGER      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       VARCHAR(100) NOT NULL,
    phone      VARCHAR(30),
    email      VARCHAR(100),
    active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    updated_by VARCHAR(50)
  )
`;

export const truckTable = `
  CREATE TABLE IF NOT EXISTS truck (
    id          INTEGER     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    unit_number VARCHAR(30) NOT NULL UNIQUE,
    plate       VARCHAR(20),
    active      BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ,
    updated_by  VARCHAR(50)
  )
`;

// compartment_litres holds each compartment's capacity in order; compartment 1 is the first.
export const trailerTable = `
  CREATE TABLE IF NOT EXISTS trailer (
    id                 INTEGER     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    unit_number        VARCHAR(30) NOT NULL UNIQUE,
    plate              VARCHAR(20),
    compartment_litres INTEGER[]   NOT NULL CHECK (cardinality(compartment_litres) >= 1),
    active             BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ,
    updated_by         VARCHAR(50)
  )
`;

// A truck or trailer out of rotation from one date to another (inclusive); no end date means until further notice.
export const equipmentOutageTable = `
  CREATE TABLE IF NOT EXISTS equipment_outage (
    id             INTEGER      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    equipment_type VARCHAR(10)  NOT NULL CHECK (equipment_type IN (${quoted(Object.values(EquipmentType))})),
    equipment_id   INTEGER      NOT NULL,
    from_date      DATE         NOT NULL,
    to_date        DATE         CHECK (to_date >= from_date),
    reason         VARCHAR(200),
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ,
    updated_by     VARCHAR(50)
  )
`;

export const tripTable = `
  CREATE TABLE IF NOT EXISTS dispatch_trip (
    id           INTEGER      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    planned_date DATE         NOT NULL,
    origin       VARCHAR(200) NOT NULL,
    truck_id     INTEGER      NOT NULL REFERENCES truck (id),
    trailer_id   INTEGER      NOT NULL REFERENCES trailer (id),
    driver_id    INTEGER      NOT NULL REFERENCES driver (id),
    status       VARCHAR(20)  NOT NULL DEFAULT '${TripStatus.Planned}'
                 CHECK (status IN (${quoted(Object.values(TripStatus))})),
    started_at   TIMESTAMPTZ,
    ended_at     TIMESTAMPTZ  CHECK (ended_at >= started_at),
    created_by   VARCHAR(50),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ,
    updated_by   VARCHAR(50)
  )
`;

export const loadTable = `
  CREATE TABLE IF NOT EXISTS dispatch_load (
    id         INTEGER      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    trip_id    INTEGER      NOT NULL REFERENCES dispatch_trip (id),
    sequence   INTEGER      NOT NULL,
    terminal   VARCHAR(200) NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (trip_id, sequence)
  )
`;

export const loadCompartmentTable = `
  CREATE TABLE IF NOT EXISTS dispatch_load_compartment (
    id                 INTEGER          GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    load_id            INTEGER          NOT NULL REFERENCES dispatch_load (id),
    compartment_number INTEGER          NOT NULL,
    product            VARCHAR(10)      NOT NULL CHECK (product IN (${quoted(Object.values(FuelProduct))})),
    litres             DOUBLE PRECISION NOT NULL CHECK (litres > 0),
    site_id            INTEGER          NOT NULL REFERENCES site (id),
    created_at         TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    UNIQUE (load_id, compartment_number)
  )
`;

// Append-only: what was really delivered from a compartment. The latest row stands; the plan is never rewritten.
export const adjustmentTable = `
  CREATE TABLE IF NOT EXISTS dispatch_adjustment (
    id               INTEGER          GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    compartment_id   INTEGER          NOT NULL REFERENCES dispatch_load_compartment (id),
    delivered_litres DOUBLE PRECISION NOT NULL CHECK (delivered_litres >= 0),
    reason           VARCHAR(200)     NOT NULL,
    created_by       VARCHAR(50),
    created_at       TIMESTAMPTZ      NOT NULL DEFAULT NOW()
  )
`;

export const dipRequestTable = `
  CREATE TABLE IF NOT EXISTS dip_request (
    id           INTEGER     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    site_id      INTEGER     NOT NULL REFERENCES site (id),
    requested_by VARCHAR(50),
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )
`;
