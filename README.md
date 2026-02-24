# Perfume Database & Search API

I built this project to take a messy CSV of ~24,000 perfumes and turn it into a clean, normalized PostgreSQL database with a fast search API on top.

The idea was simple: I wanted to search for perfumes by their scent notes (like "vanilla" or "amber") and have the results ranked intelligently — not just filtered.

## What It Does

**Data Pipeline (Python)**

- Reads the raw CSV, removes duplicates and bad rows
- Splits fragrance notes (Top / Middle / Base) into separate records
- Loads everything into 3 normalized PostgreSQL tables

**Search API (Node.js / Express)**

- Fuzzy search by name, brand, gender, or scent notes
- Searches like "dior" will match "Christian Dior" — no exact spelling needed
- When you search by multiple notes, perfumes that match more of them rank higher
- Scoring formula: `(matched_notes × 2) + rating`
- Paginated results with response times under 50ms on indexed queries

## Tech Stack

- **Python 3.12** — Pandas, Psycopg2
- **Node.js 18+** — Express, pg (with connection pooling)
- **PostgreSQL** — with B-Tree indexes for performance
- **Tools** — pgAdmin 4, Postman, VS Code

## Database Schema

```
perfumes        → id, name, brand, gender, rating
notes           → id, note_name
perfume_notes   → perfume_id, note_id, type ('Top' / 'Middle' / 'Base')
```

## Project Structure

```
├── clean_dataset.py              # Python ETL pipeline
├── backend/
│   ├── src/
│   │   ├── db.js                 # PostgreSQL connection pool
│   │   ├── searchService.js      # Query builder + scoring logic
│   │   └── index.js              # Express routes & server
│   ├── migrations/
│   │   └── indexes.sql           # Performance indexes
│   ├── .env.example              # Environment variable template
│   └── package.json
└── README.md
```

## Getting Started

### 1. Set Up the Database

Make sure PostgreSQL is running. Create a database called `perfume_db`, then run the Python pipeline:

```bash
pip install pandas psycopg2-binary
python clean_dataset.py
```

### 2. Apply Indexes

Run this once to speed up search queries:

```bash
psql -U postgres -d perfume_db -f backend/migrations/indexes.sql
```

### 3. Configure the API

```bash
cd backend
cp .env.example .env
```

Open `.env` and fill in your PostgreSQL password. Then install and start:

```bash
npm install
npm start
```

The API will be running at `http://localhost:3000`.

## API Endpoints

### `GET /health`

Health check — returns `{ "status": "ok" }`.

### `GET /search`

Search perfumes with any combination of filters:

| Param    | Description                   | Example                |
| -------- | ----------------------------- | ---------------------- |
| `name`   | Fuzzy perfume name            | `?name=sauvage`        |
| `brand`  | Fuzzy brand name              | `?brand=dior`          |
| `gender` | Gender filter                 | `?gender=men`          |
| `notes`  | Comma-separated scent notes   | `?notes=vanilla,amber` |
| `limit`  | Results per page (default 20) | `?limit=10`            |
| `offset` | Pagination offset             | `?offset=20`           |

**Examples:**

```bash
# Perfumes with vanilla and amber — best matches ranked first
curl "http://localhost:3000/search?notes=vanilla,amber"

# Dior men's fragrances with oud
curl "http://localhost:3000/search?brand=dior&gender=men&notes=oud"

# Fuzzy name search
curl "http://localhost:3000/search?name=sauvage"
```

### `GET /perfumes/:id`

Get full details for a single perfume (all notes grouped by type).

```bash
curl "http://localhost:3000/perfumes/23784"
```

## Sample Response

```json
{
  "meta": {
    "totalCount": 312,
    "returned": 20,
    "limit": 20,
    "offset": 0,
    "elapsed_ms": 18
  },
  "data": [
    {
      "id": 1234,
      "name": "Tobacco Vanille",
      "brand": "Tom Ford",
      "gender": "unisex",
      "rating": 4.21,
      "match_count": 2,
      "score": 8.21,
      "matched_notes": [
        { "note": "vanilla", "type": "Middle" },
        { "note": "amber", "type": "Base" }
      ]
    }
  ]
}
```

## What I Learned

- How to normalize messy real-world data into a relational schema
- Building parameterized SQL queries dynamically (safe from injection)
- Using PostgreSQL indexes to cut query times from 400ms+ to under 50ms
- Designing a scoring/ranking system that goes beyond simple filtering
