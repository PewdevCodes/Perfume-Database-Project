# 🌸 Perfume Data Engineering & Search Engine

An end-to-end data pipeline that transforms a raw fragrance dataset into a searchable PostgreSQL relational database.

## 🚀 Features
* **Data Cleaning:** Processed 24,000+ rows using Pandas, handling duplicates and null values.
* **Normalization:** Extracted 1,600+ unique notes into a relational schema (Perfumes, Notes, and Bridge tables).
* **Database Migration:** Automated data upload using `psycopg2` with error handling for decimal formatting.
* **Search Engine:** A Python-based CLI to query perfumes by specific notes and ratings.

## 🛠️ Tech Stack
* **Language:** Python 3.12
* **Libraries:** Pandas, Psycopg2
* **Database:** PostgreSQL
* **Tools:** pgAdmin 4, VS Code

## 📊 Database Schema


## How to Run
1. Clone the repo.
2. Install dependencies: `pip install pandas psycopg2-binary`.
3. Set up the SQL tables using the provided schema.
4. Run `clean_dataset.py` to migrate data.
5. Use `search_perfumes.py` to explore.