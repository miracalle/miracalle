-- Optional internal research tables after model.sql. Intervals are UTC seconds [start, end).
-- No direct publication. Only reviewed, privacy-screened aggregates may leave this layer.
PRAGMA foreign_keys = ON;

CREATE TABLE observation_place (
    id INTEGER PRIMARY KEY,
    scale TEXT NOT NULL,
    registry TEXT NOT NULL,
    code TEXT NOT NULL,
    edition TEXT NOT NULL,
    label TEXT NOT NULL,
    timezone TEXT NOT NULL,
    UNIQUE (registry,code,edition)
) STRICT;

CREATE TABLE data_source (
    id INTEGER PRIMARY KEY,
    label TEXT NOT NULL,
    origin TEXT NOT NULL CHECK (origin IN ('community','official','sensor','model','publication','other')),
    provenance_ref TEXT NOT NULL,
    edition TEXT NOT NULL,
    UNIQUE (provenance_ref,edition)
) STRICT;

CREATE TABLE measure (
    code TEXT PRIMARY KEY,
    definition TEXT NOT NULL,
    unit TEXT NOT NULL
) STRICT;

-- A measured zero is evidence. An absent observation means the condition is unknown.
CREATE TABLE observation (
    id INTEGER PRIMARY KEY,
    source_id INTEGER NOT NULL REFERENCES data_source(id),
    source_record TEXT NOT NULL,
    place_id INTEGER NOT NULL REFERENCES observation_place(id),
    measure_code TEXT NOT NULL REFERENCES measure(code),
    start_at INTEGER NOT NULL,
    end_at INTEGER NOT NULL CHECK (end_at > start_at),
    recorded_at INTEGER NOT NULL,
    value REAL NOT NULL,
    report_id INTEGER REFERENCES report(id),
    authority_id INTEGER REFERENCES authority(id),
    UNIQUE (source_id,source_record,measure_code,place_id,start_at,end_at)
) STRICT;

CREATE INDEX observations_by_place ON observation(place_id,measure_code,start_at);

-- Split terms at changes in leadership or affiliation. The winner and governing group can differ.
CREATE TABLE administration_period (
    id INTEGER PRIMARY KEY,
    authority_id INTEGER NOT NULL REFERENCES authority(id),
    place_id INTEGER NOT NULL REFERENCES observation_place(id),
    term_ref TEXT NOT NULL,
    start_at INTEGER NOT NULL,
    end_at INTEGER CHECK (end_at > start_at),
    source_id INTEGER NOT NULL REFERENCES data_source(id),
    UNIQUE (authority_id,place_id,start_at)
) STRICT;

CREATE TABLE affiliation (
    period_id INTEGER NOT NULL REFERENCES administration_period(id),
    basis TEXT NOT NULL CHECK (basis IN ('election','in_office')),
    party_or_independent TEXT NOT NULL,
    source_id INTEGER NOT NULL REFERENCES data_source(id),
    PRIMARY KEY (period_id,basis,party_or_independent)
) STRICT;

-- Only one unambiguous, fully covering term is eligible. Joining coalition members here
-- would multiply each recorded count by the number of parties.
CREATE VIEW observation_period AS
SELECT o.id AS observation_id, min(a.id) AS period_id
FROM observation o JOIN administration_period a
  ON o.authority_id=a.authority_id AND o.place_id=a.place_id
  AND o.end_at>a.start_at AND (a.end_at IS NULL OR o.start_at<a.end_at)
GROUP BY o.id
HAVING count(*)=1 AND min(a.start_at)<=o.start_at AND (max(a.end_at) IS NULL OR max(a.end_at)>=o.end_at);
