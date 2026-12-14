PRAGMA foreign_keys = ON;

CREATE TABLE fuente (
    codigo TEXT PRIMARY KEY,
    ficha TEXT NOT NULL CHECK (json_valid(ficha))
) STRICT;

CREATE TABLE alcaldia (
    cvegeo TEXT PRIMARY KEY CHECK (cvegeo GLOB '09[0-9][0-9][0-9]'),
    nombre TEXT NOT NULL UNIQUE
) STRICT;

CREATE TABLE locatel_mes (
    mes TEXT NOT NULL,
    cvegeo TEXT REFERENCES alcaldia,
    tema TEXT NOT NULL,
    solicitudes INTEGER NOT NULL CHECK (solicitudes > 0),
    con_colonia INTEGER NOT NULL CHECK (con_colonia BETWEEN 0 AND solicitudes),
    CHECK (cvegeo IS NOT NULL OR con_colonia = 0)
) STRICT;

CREATE UNIQUE INDEX mes_unico ON locatel_mes(mes, coalesce(cvegeo,''), tema);

CREATE TABLE locatel_colonia (
    anio TEXT NOT NULL,
    cvegeo TEXT NOT NULL REFERENCES alcaldia,
    colonia_datos TEXT NOT NULL,
    tema TEXT NOT NULL,
    solicitudes INTEGER NOT NULL CHECK (solicitudes >= 10),
    PRIMARY KEY (anio, cvegeo, colonia_datos, tema)
) STRICT;

CREATE TABLE ensu (
    mes TEXT NOT NULL,
    entidad TEXT NOT NULL,
    area TEXT NOT NULL,
    problema TEXT NOT NULL,
    porcentaje REAL NOT NULL,
    ic90_inf REAL NOT NULL,
    ic90_sup REAL NOT NULL,
    cv_pct REAL NOT NULL CHECK (cv_pct >= 0),
    precision TEXT NOT NULL CHECK (precision IN ('alta','moderada','baja')),
    fila INTEGER NOT NULL CHECK (fila > 0),
    CHECK (ic90_inf BETWEEN 0 AND porcentaje AND ic90_sup BETWEEN porcentaje AND 100),
    PRIMARY KEY (mes, entidad, area, problema),
    UNIQUE (mes, fila)
) STRICT;

-- These totals already include the requests represented in locatel_colonia.
CREATE VIEW locatel_cdmx AS
SELECT mes, tema, sum(solicitudes) AS solicitudes,
       sum(CASE WHEN cvegeo IS NULL THEN solicitudes ELSE 0 END) AS sin_alcaldia,
       sum(con_colonia) AS con_colonia
FROM locatel_mes GROUP BY mes, tema;
