import pandas as pd
import psycopg2

# --- STEPS 1-3: LOADING AND CLEANING ---
df = pd.read_csv('fra_cleaned.csv', 
                 encoding='latin1',
                 sep=';', 
                 on_bad_lines='skip')

print(f"Initial load: {len(df)} rows.")

# Check Column Names
actual_columns = df.columns.tolist()

# Remove Duplicates
df = df.drop_duplicates()

# Clean Missing Values
target_col = 'Perfume' if 'Perfume' in actual_columns else actual_columns[1]
df = df.dropna(subset=[target_col])
print(f"After cleaning: {len(df)} rows ready for database.")

# --- STEP 4: CONVERT NOTES INTO LISTS ---
def split_notes(val):
    if pd.isna(val) or val == "" or str(val).lower() == 'nan':
        return []
    return [x.strip().lower() for x in str(val).split(",")]

notes_mapping = {
    "Top": "top_notes_list",
    "Middle": "middle_notes_list",
    "Base": "base_notes_list"
}

for original_col, new_col_name in notes_mapping.items():
    if original_col in df.columns:
        df[new_col_name] = df[original_col].apply(split_notes)

# --- STEP 7-9: DATABASE CONNECTION & MIGRATION ---
conn = None
try:
    conn = psycopg2.connect(
        host="localhost",
        database="perfume_db",
        user="postgres",
        password="Shantanu@12345"
    )
    cursor = conn.cursor()
    print("Connected to database. Starting migration...")

    for index, row in df.iterrows():
        # --- FIX: Convert decimal comma to dot for PostgreSQL float ---
        # Example: "1,42" becomes 1.42
        raw_rating = str(row["Rating Value"]).replace(',', '.')
        try:
            clean_rating = float(raw_rating)
        except ValueError:
            clean_rating = 0.0 # Default if data is missing or corrupted

        # 1. Insert Perfume
        cursor.execute("""
            INSERT INTO perfumes (name, brand, gender, rating) 
            VALUES (%s, %s, %s, %s) 
            RETURNING id
        """, (
            row["Perfume"],
            row["Brand"],
            row["Gender"],
            clean_rating  # Using the cleaned float
        ))
        perfume_id = cursor.fetchone()[0]

        # 2. Helper function to handle notes
        def link_notes(notes_list, note_type):
            for note in notes_list:
                # Insert note if it doesn't exist, get ID regardless
                cursor.execute("""
                    INSERT INTO notes (note_name) 
                    VALUES (%s) 
                    ON CONFLICT (note_name) DO UPDATE SET note_name = EXCLUDED.note_name 
                    RETURNING id
                """, (note,))
                note_id = cursor.fetchone()[0]
                
                # Link perfume to the note in the bridge table
                cursor.execute("""
                    INSERT INTO perfume_notes (perfume_id, note_id, type) 
                    VALUES (%s, %s, %s)
                """, (perfume_id, note_id, note_type))

        # Process the three categories of notes
        link_notes(row['top_notes_list'], 'Top')
        link_notes(row['middle_notes_list'], 'Middle')
        link_notes(row['base_notes_list'], 'Base')

        # Optional: Print progress every 1000 rows
        if index % 1000 == 0:
            print(f"Processed {index} / {len(df)} rows...")

    # Commit changes to make them permanent
    conn.commit()
    print(f"Migration successful! {len(df)} perfumes and their notes are now in PostgreSQL.")

except Exception as e:
    print(f"Error during migration: {e}")
    if conn:
        conn.rollback() # Undo changes if an error occurs to prevent partial data
finally:
    if conn:
        cursor.close()
        conn.close()