-- Reference model in SQLite. Enable foreign keys on every connection.
-- Store instants as UTC seconds. Public readers receive only approved views, never this file.
PRAGMA foreign_keys = ON;

CREATE TABLE topic (
    code TEXT PRIMARY KEY,
    label_es TEXT NOT NULL,
    private_only INTEGER NOT NULL DEFAULT 1 CHECK (private_only IN (0,1))
) STRICT;

CREATE TABLE topic_version (
    topic TEXT NOT NULL REFERENCES topic(code),
    version INTEGER NOT NULL CHECK (version > 0),
    attributes_schema TEXT NOT NULL CHECK (json_type(attributes_schema) = 'object'),
    PRIMARY KEY (topic, version)
) STRICT;

CREATE TRIGGER preserve_topic_version BEFORE UPDATE ON topic_version
BEGIN
    SELECT RAISE(ABORT, 'Register a new version to change a form');
END;

-- One real-world problem, incident or proposal can accumulate many accounts.
CREATE TABLE civic_case (
    id INTEGER PRIMARY KEY,
    topic TEXT NOT NULL REFERENCES topic(code),
    restricted INTEGER NOT NULL DEFAULT 1 CHECK (restricted IN (0,1)),
    opened_at INTEGER NOT NULL
) STRICT;

-- A report is a private submission. Its shape is validated against the selected topic version on intake.
CREATE TABLE report (
    id INTEGER PRIMARY KEY,
    case_id INTEGER NOT NULL,
    topic TEXT NOT NULL,
    version INTEGER NOT NULL,
    submitted_at INTEGER NOT NULL,
    observed_at INTEGER,
    narrative TEXT,
    location_notes TEXT,
    geometry_json TEXT CHECK (json_type(geometry_json) = 'object'),
    attributes TEXT NOT NULL DEFAULT '{}' CHECK (json_type(attributes) = 'object'),
    allow_public_media INTEGER NOT NULL DEFAULT 0 CHECK (allow_public_media IN (0,1)),
    FOREIGN KEY (case_id) REFERENCES civic_case(id),
    FOREIGN KEY (topic, version) REFERENCES topic_version(topic, version)
) STRICT;

CREATE TABLE evidence (
    id INTEGER PRIMARY KEY,
    report_id INTEGER NOT NULL REFERENCES report(id),
    media_type TEXT NOT NULL,
    private_key TEXT NOT NULL UNIQUE,
    captured_at INTEGER
) STRICT;

-- A city, state agency or utility may be responsible, independently of the location.
CREATE TABLE authority (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    jurisdiction TEXT NOT NULL
) STRICT;

CREATE TABLE referral (
    id INTEGER PRIMARY KEY,
    case_id INTEGER NOT NULL REFERENCES civic_case(id),
    authority_id INTEGER NOT NULL REFERENCES authority(id),
    channel TEXT NOT NULL,
    authorization_ref TEXT NOT NULL,
    sent_at INTEGER,
    received_at INTEGER,
    official_reference TEXT,
    CHECK (received_at IS NULL OR (sent_at IS NOT NULL AND received_at >= sent_at)),
    UNIQUE (id, case_id)
) STRICT;

-- Receipt, an agency's closure claim and independent confirmation are different facts.
CREATE TABLE case_event (
    id INTEGER PRIMARY KEY,
    case_id INTEGER NOT NULL REFERENCES civic_case(id),
    referral_id INTEGER,
    kind TEXT NOT NULL CHECK (kind IN ('observed','response','work_started','closure_claim',
        'confirmed_fixed','still_present','reopened','correction','other')),
    occurred_at INTEGER NOT NULL,
    source_ref TEXT NOT NULL,
    public_summary TEXT,
    reviewed_at INTEGER,
    CHECK (kind NOT IN ('response','work_started','closure_claim') OR referral_id IS NOT NULL),
    FOREIGN KEY (referral_id, case_id) REFERENCES referral(id, case_id)
) STRICT;

-- Publish a reviewed description instead of copying raw submission text or private coordinates.
CREATE TABLE case_page (
    case_id INTEGER PRIMARY KEY REFERENCES civic_case(id),
    path TEXT NOT NULL UNIQUE CHECK (path GLOB '/reportes/?*'),
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    public_place TEXT,
    published_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL CHECK (updated_at >= published_at),
    reviewer_ref TEXT NOT NULL,
    withdrawn_at INTEGER,
    search_approved_at INTEGER
) STRICT;

-- Use stable identifiers for geographic aggregation. A corridor can cross municipalities.
CREATE TABLE case_area (
    case_id INTEGER NOT NULL REFERENCES civic_case(id),
    municipality_code TEXT NOT NULL CHECK (municipality_code GLOB '[0-9][0-9][0-9][0-9][0-9]'),
    PRIMARY KEY (case_id, municipality_code)
) STRICT;

-- Only separately rendered, reviewed derivatives belong here. Originals stay private.
CREATE TABLE media_release (
    evidence_id INTEGER PRIMARY KEY REFERENCES evidence(id),
    kind TEXT NOT NULL CHECK (kind IN ('photo','video')),
    public_path TEXT NOT NULL UNIQUE CHECK (public_path GLOB '/media/?*'),
    caption TEXT NOT NULL,
    preview_path TEXT CHECK (preview_path GLOB '/media/?*'),
    transcript TEXT,
    released_at INTEGER NOT NULL,
    reviewer_ref TEXT NOT NULL,
    revoked_at INTEGER,
    CHECK (kind != 'video' OR preview_path IS NOT NULL)
) STRICT;

-- Hubs and original reporting can each cover many cases. No automatic article per submission.
CREATE TABLE publication (
    id INTEGER PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('hub','news')),
    path TEXT NOT NULL UNIQUE,
    headline TEXT NOT NULL,
    body TEXT NOT NULL CHECK (length(trim(body)) > 0),
    byline TEXT,
    author_url TEXT,
    published_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL CHECK (updated_at >= published_at),
    withdrawn_at INTEGER,
    search_approved_at INTEGER,
    CHECK ((kind='hub' AND path GLOB '/mx/?*') OR
           (kind='news' AND path GLOB '/noticias/?*' AND byline IS NOT NULL
            AND length(trim(byline)) > 0 AND author_url IS NOT NULL))
) STRICT;

CREATE TABLE publication_case (
    publication_id INTEGER NOT NULL REFERENCES publication(id),
    case_id INTEGER NOT NULL REFERENCES case_page(case_id),
    PRIMARY KEY (publication_id, case_id)
) STRICT;

CREATE VIEW public_cases AS
SELECT p.path, p.title, p.summary, p.public_place, t.code AS topic, p.published_at, p.updated_at
FROM case_page p JOIN civic_case c ON c.id=p.case_id JOIN topic t ON t.code=c.topic
WHERE t.private_only=0 AND c.restricted=0 AND p.withdrawn_at IS NULL
  AND EXISTS (SELECT 1 FROM report r WHERE r.case_id=c.id)
  AND NOT EXISTS (SELECT 1 FROM report r JOIN topic s ON s.code=r.topic
                  WHERE r.case_id=c.id AND s.private_only=1);

CREATE VIEW public_areas AS
SELECT DISTINCT v.path, a.municipality_code
FROM public_cases v JOIN case_page p USING(path) JOIN case_area a USING(case_id);

CREATE VIEW public_media AS
SELECT v.path AS case_path, m.kind, m.public_path, m.caption, m.preview_path, m.transcript, m.released_at
FROM public_cases v JOIN case_page p USING(path) JOIN report r USING(case_id)
JOIN evidence e ON e.report_id=r.id JOIN media_release m ON m.evidence_id=e.id
WHERE r.allow_public_media=1 AND m.revoked_at IS NULL;

CREATE VIEW public_timeline AS
SELECT v.path AS case_path, e.kind, e.occurred_at, e.public_summary, a.name AS authority
FROM public_cases v JOIN case_page p USING(path) JOIN case_event e USING(case_id)
LEFT JOIN referral f ON f.id=e.referral_id LEFT JOIN authority a ON a.id=f.authority_id
WHERE e.reviewed_at IS NOT NULL AND e.public_summary IS NOT NULL;

CREATE VIEW public_referrals AS
SELECT v.path AS case_path, a.name AS recipient, a.jurisdiction, f.sent_at, f.received_at
FROM public_cases v JOIN case_page p USING(path) JOIN referral f USING(case_id)
JOIN authority a ON a.id=f.authority_id
WHERE f.sent_at IS NOT NULL;

-- Hold dependent coverage for re-review if a cited case becomes restricted or withdrawn.
CREATE VIEW public_publications AS
SELECT u.kind, u.path, u.headline, u.body, u.byline, u.author_url, u.published_at, u.updated_at
FROM publication u JOIN publication_case l ON l.publication_id=u.id
JOIN case_page p ON p.case_id=l.case_id LEFT JOIN public_cases v ON v.path=p.path
WHERE u.withdrawn_at IS NULL
GROUP BY u.id HAVING count(*)=count(v.path);

CREATE VIEW public_citations AS
SELECT v.path AS publication_path, c.path AS case_path
FROM public_publications v JOIN publication u USING(path)
JOIN publication_case l ON l.publication_id=u.id JOIN case_page c ON c.case_id=l.case_id;

-- Other public pages are shareable but use noindex. A timer changing is not a content edit.
CREATE VIEW search_pages AS
SELECT 'case' AS kind, v.path, v.title, v.published_at, v.updated_at
FROM public_cases v JOIN case_page p USING(path)
WHERE p.search_approved_at IS NOT NULL
UNION ALL
SELECT v.kind, v.path, v.headline, v.published_at, v.updated_at
FROM public_publications v JOIN publication u USING(path)
WHERE u.search_approved_at IS NOT NULL;

CREATE VIEW search_media AS
SELECT m.* FROM public_media m JOIN search_pages s ON m.case_path=s.path;

-- Bind the publication window to the original date. Older stories stay in the ordinary sitemap.
CREATE VIEW news_sitemap AS
SELECT path, title, published_at FROM search_pages
WHERE kind='news' AND published_at > unixepoch() - 172800 AND published_at <= unixepoch();

CREATE INDEX reports_by_case ON report(case_id,submitted_at);
CREATE INDEX evidence_by_report ON evidence(report_id);
CREATE INDEX events_by_case ON case_event(case_id,occurred_at);
CREATE INDEX areas_by_municipality ON case_area(municipality_code,case_id);
