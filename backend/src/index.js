const express = require('express');
const cors = require('cors');
const { searchPerfumes, getPerfumeById } = require('./searchService');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// ── Health check ──────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// ── GET /search ───────────────────────────────────────────────────
//
// Query parameters:
//   name   – partial name           e.g. ?name=sauvage
//   brand  – partial brand          e.g. ?brand=dior
//   gender – exact match            e.g. ?gender=for men
//   notes  – comma-separated list   e.g. ?notes=vanilla,amber,musk
//   limit  – results per page       e.g. ?limit=10   (default 20)
//   offset – pagination offset      e.g. ?offset=20
//
app.get('/search', async (req, res) => {
  try {
    const { name, brand, gender, notes, limit, offset } = req.query;

    const filters = {};
    if (name) filters.name = name;
    if (brand) filters.brand = brand;
    if (gender) filters.gender = gender;
    if (notes)
      filters.notes = notes
        .split(',')
        .map((n) => n.trim())
        .filter(Boolean);
    if (limit) filters.limit = Math.min(parseInt(limit, 10) || 20, 100);
    if (offset) filters.offset = parseInt(offset, 10) || 0;

    const { rows, totalCount, elapsed } = await searchPerfumes(filters);

    res.json({
      meta: {
        totalCount,
        returned: rows.length,
        limit: filters.limit || 20,
        offset: filters.offset || 0,
        elapsed_ms: elapsed,
      },
      data: rows,
    });
  } catch (err) {
    console.error('Search error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── GET /perfumes/:id ─────────────────────────────────────────────
app.get('/perfumes/:id', async (req, res) => {
  try {
    const perfume = await getPerfumeById(req.params.id);
    if (!perfume) return res.status(404).json({ error: 'Perfume not found' });
    res.json({ data: perfume });
  } catch (err) {
    console.error('Detail error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── Start server ──────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`Perfume Search API running → http://localhost:${PORT}`);
  console.log(
    `Try: http://localhost:${PORT}/search?notes=vanilla,amber&brand=dior`,
  );
});
