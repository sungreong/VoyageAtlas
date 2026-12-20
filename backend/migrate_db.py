import sqlite3
import os

def migrate():
    db_path = './voyage.db'
    if not os.path.exists(db_path):
        print(f"Database {db_path} not found. Skipping manual migration.")
        return

    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    for table, column, definition in [
        ("trip", "journal", "JSON"),
        ("travelevent", "journal", "JSON"),
        ("eventmedia", "favorite", "BOOLEAN NOT NULL DEFAULT 0"),
    ]:
        columns = {row[1] for row in cursor.execute(f"PRAGMA table_info({table})")}
        if columns and column not in columns:
            cursor.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")

    event_columns = {row[1] for row in cursor.execute("PRAGMA table_info(travelevent)")}
    if event_columns and "timing" not in event_columns:
        cursor.execute("ALTER TABLE travelevent ADD COLUMN timing JSON")

    columns_to_add = [
        ("captured_at", "DATETIME"),
        ("lat", "FLOAT"),
        ("lng", "FLOAT"),
        ("city", "VARCHAR"),
        ("country", "VARCHAR")
    ]

    for col_name, col_type in columns_to_add:
        try:
            print(f"Adding column {col_name} to eventmedia table...")
            cursor.execute(f"ALTER TABLE eventmedia ADD COLUMN {col_name} {col_type}")
            print(f"Column {col_name} added successfully.")
        except sqlite3.OperationalError as e:
            if "duplicate column name" in str(e).lower():
                print(f"Column {col_name} already exists.")
            else:
                print(f"Error adding column {col_name}: {e}")

    trip_columns = [
        ("note", "TEXT"),
        ("cost", "FLOAT")
    ]
    
    for col_name, col_type in trip_columns:
        try:
            print(f"Adding column {col_name} to trip table...")
            cursor.execute(f"ALTER TABLE trip ADD COLUMN {col_name} {col_type}")
            print(f"Column {col_name} added successfully.")
        except sqlite3.OperationalError as e:
            if "duplicate column name" in str(e).lower():
                print(f"Column {col_name} already exists.")
            else:
                print(f"Error adding column {col_name}: {e}")

    conn.commit()
    conn.close()
    print("Migration complete.")

if __name__ == "__main__":
    migrate()
