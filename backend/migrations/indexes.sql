-- ================================================================
-- Perfume Database — Schema & Performance Indexes
-- ================================================================
-- Run once against your `perfume_db` database.
-- If the tables already exist from clean_dataset.py, skip to the
-- index section below.
-- ================================================================

-- ── Tables (reference — already created by the Python pipeline) ──

/*
CREATE TABLE IF NOT EXISTS perfumes (
    id      SERIAL PRIMARY KEY,
    name    VARCHAR(255) NOT NULL,
    brand   VARCHAR(255),
    gender  VARCHAR(50),
    rating  REAL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS notes (
    id        SERIAL PRIMARY KEY,
    note_name VARCHAR(150) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS perfume_notes (
    perfume_id INT REFERENCES perfumes(id) ON DELETE CASCADE,
    note_id    INT REFERENCES notes(id)    ON DELETE CASCADE,
    type       VARCHAR(10) CHECK (type IN ('Top', 'Middle', 'Base')),
    PRIMARY KEY (perfume_id, note_id, type)
);
*/

-- ================================================================
-- B-Tree indexes for fast ILIKE / equality lookups
-- ================================================================
-- These significantly speed up filtered queries on ~24 000 rows.
-- Using lower() + varchar_pattern_ops supports the leading-wildcard
-- ILIKE patterns used by the search service.
-- ================================================================

-- Perfume name — supports:  WHERE p.name ILIKE '%sauvage%'
CREATE INDEX IF NOT EXISTS idx_perfumes_name
    ON perfumes (lower(name) varchar_pattern_ops);

-- Brand — supports:  WHERE p.brand ILIKE '%dior%'
CREATE INDEX IF NOT EXISTS idx_perfumes_brand
    ON perfumes (lower(brand) varchar_pattern_ops);

-- Gender — supports:  WHERE p.gender ILIKE 'for men'
CREATE INDEX IF NOT EXISTS idx_perfumes_gender
    ON perfumes (gender);

-- Rating — supports ORDER BY rating DESC
CREATE INDEX IF NOT EXISTS idx_perfumes_rating
    ON perfumes (rating DESC);

-- Note name — supports:  WHERE n.note_name ILIKE '%vanilla%'
CREATE INDEX IF NOT EXISTS idx_notes_name
    ON notes (lower(note_name) varchar_pattern_ops);

-- Bridge table foreign keys (speeds up JOIN fan-out)
CREATE INDEX IF NOT EXISTS idx_pn_perfume_id
    ON perfume_notes (perfume_id);

CREATE INDEX IF NOT EXISTS idx_pn_note_id
    ON perfume_notes (note_id);

-- Composite covering index for the bridge table
CREATE INDEX IF NOT EXISTS idx_pn_perfume_note_type
    ON perfume_notes (perfume_id, note_id, type);

-- ================================================================
-- Analyze tables so the planner picks these new indexes
-- ================================================================
ANALYZE perfumes;
ANALYZE notes;
ANALYZE perfume_notes;
