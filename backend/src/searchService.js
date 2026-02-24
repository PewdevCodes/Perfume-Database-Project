const pool = require('./db');

/**
 * Search perfumes with dynamic filters and intelligent ranking.
 *
 * @param {Object}   filters
 * @param {string}  [filters.name]    - partial perfume name  (fuzzy)
 * @param {string}  [filters.brand]   - partial brand name    (fuzzy)
 * @param {string}  [filters.gender]  - exact gender value
 * @param {string[]}[filters.notes]   - one or more note names (fuzzy)
 * @param {number}  [filters.limit]   - max rows (default 20)
 * @param {number}  [filters.offset]  - pagination offset
 * @returns {Promise<{rows: Array, totalCount: number, elapsed: number}>}
 */
async function searchPerfumes(filters = {}) {
  const { name, brand, gender, notes = [], limit = 20, offset = 0 } = filters;

  // We'll collect WHERE conditions & parameterised values dynamically.
  const conditions = [];
  const values = [];
  let paramIndex = 1; // $1, $2, …

  // ── Scalar filters (applied as WHERE clauses) ────────────────────
  if (name) {
    conditions.push(`p.name ILIKE $${paramIndex}`);
    values.push(`%${name}%`);
    paramIndex++;
  }

  if (brand) {
    conditions.push(`p.brand ILIKE $${paramIndex}`);
    values.push(`%${brand}%`);
    paramIndex++;
  }

  if (gender) {
    conditions.push(`p.gender ILIKE $${paramIndex}`);
    values.push(gender);
    paramIndex++;
  }

  // ── Note-based search with intelligent scoring ───────────────────
  //
  // Strategy:
  //   1. LEFT JOIN perfumes → perfume_notes → notes
  //   2. Count how many of the *requested* notes each perfume matches
  //   3. Score = (match_count * 2) + rating
  //   4. HAVING match_count >= 1 to keep only relevant results
  //   5. ORDER BY score DESC

  const hasNoteFilter = notes.length > 0;

  // Build note ILIKE conditions for the JOIN
  let noteConditionSQL = '';
  if (hasNoteFilter) {
    const noteClauses = notes.map((_, i) => {
      values.push(`%${notes[i]}%`);
      return `n.note_name ILIKE $${paramIndex++}`;
    });
    noteConditionSQL = `AND (${noteClauses.join(' OR ')})`;
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // ── Main query ───────────────────────────────────────────────────
  //
  // When notes are supplied we score by (matches * 2) + rating.
  // When no notes are supplied we simply order by rating DESC.

  const scoreExpr = hasNoteFilter
    ? `(COUNT(DISTINCT n.id)::int * 2) + p.rating`
    : `p.rating`;

  const havingClause = hasNoteFilter ? 'HAVING COUNT(n.id) >= 1' : '';

  const query = `
    SELECT
      p.id,
      p.name,
      p.brand,
      p.gender,
      ROUND(p.rating::numeric, 2)                     AS rating,
      COUNT(DISTINCT n.id)::int                         AS match_count,
      ROUND((${scoreExpr})::numeric, 2)                AS score,
      COALESCE(
        json_agg(
          DISTINCT jsonb_build_object(
            'note', n.note_name,
            'type', pn.type
          )
        ) FILTER (WHERE n.note_name IS NOT NULL),
        '[]'
      )                                                AS matched_notes
    FROM perfumes p
    LEFT JOIN perfume_notes pn ON pn.perfume_id = p.id
    LEFT JOIN notes n          ON n.id = pn.note_id ${noteConditionSQL}
    ${whereClause}
    GROUP BY p.id
    ${havingClause}
    ORDER BY score DESC, p.name ASC
    LIMIT  $${paramIndex++}
    OFFSET $${paramIndex++}
  `;

  values.push(limit, offset);

  // ── Count query (for pagination metadata) ────────────────────────
  //
  // We wrap the main query as a sub-select so the count respects all
  // the same filters and HAVING clause.
  const countQuery = `
    SELECT COUNT(*) AS total FROM (
      SELECT p.id
      FROM perfumes p
      LEFT JOIN perfume_notes pn ON pn.perfume_id = p.id
      LEFT JOIN notes n          ON n.id = pn.note_id ${noteConditionSQL}
      ${whereClause}
      GROUP BY p.id
      ${havingClause}
    ) sub
  `;

  // The count query uses the same param values except limit/offset
  const countValues = values.slice(0, values.length - 2);

  // ── Execute both in parallel ─────────────────────────────────────
  const start = Date.now();
  const [dataResult, countResult] = await Promise.all([
    pool.query(query, values),
    pool.query(countQuery, countValues),
  ]);
  const elapsed = Date.now() - start;

  return {
    rows: dataResult.rows,
    totalCount: parseInt(countResult.rows[0].total, 10),
    elapsed,
  };
}

/**
 * Fetch full details for a single perfume, with ALL its notes grouped by type.
 */
async function getPerfumeById(id) {
  const query = `
    SELECT
      p.id,
      p.name,
      p.brand,
      p.gender,
      ROUND(p.rating::numeric, 2) AS rating,
      COALESCE(
        json_agg(
          jsonb_build_object('note', n.note_name, 'type', pn.type)
          ORDER BY pn.type, n.note_name
        ) FILTER (WHERE n.note_name IS NOT NULL),
        '[]'
      ) AS notes
    FROM perfumes p
    LEFT JOIN perfume_notes pn ON pn.perfume_id = p.id
    LEFT JOIN notes n          ON n.id = pn.note_id
    WHERE p.id = $1
    GROUP BY p.id
  `;

  const { rows } = await pool.query(query, [id]);
  return rows[0] || null;
}

module.exports = { searchPerfumes, getPerfumeById };
