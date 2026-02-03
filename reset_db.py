import sqlite3
import os

DB_FILE = 'weather_diary.db'

def reset_db():
    if not os.path.exists(DB_FILE):
        print(f"Database {DB_FILE} not found.")
        return

    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()

    print("WARNING: Wiping all data...")
    
    c.execute("DELETE FROM diaries")
    print(f"Deleted {c.rowcount} diary entries.")
    
    c.execute("DELETE FROM workouts")
    print(f"Deleted {c.rowcount} workout entries.")
    
    # Optional: Reset Auto Increment counters
    c.execute("DELETE FROM sqlite_sequence WHERE name='diaries'")
    c.execute("DELETE FROM sqlite_sequence WHERE name='workouts'")

    conn.commit()
    conn.close()
    print("Database reset complete. All clean!")

if __name__ == "__main__":
    reset_db()
