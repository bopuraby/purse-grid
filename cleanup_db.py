import sqlite3

DB_FILE = 'weather_diary.db'

def cleanup():
    if not os.path.exists(DB_FILE):
        print(f"Database {DB_FILE} not found.")
        return

    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()

    print("--- Cleaning Diaries ---")
    # Delete diaries with no content
    c.execute("DELETE FROM diaries WHERE content IS NULL OR content = ''")
    print(f"Deleted {c.rowcount} empty diaries.")
    
    # Delete diaries with no date
    c.execute("DELETE FROM diaries WHERE date IS NULL OR date = ''")
    print(f"Deleted {c.rowcount} dateless diaries.")

    print("\n--- Cleaning Workouts ---")
    # Delete workouts with no date
    c.execute("DELETE FROM workouts WHERE date IS NULL OR date = ''")
    print(f"Deleted {c.rowcount} dateless workouts.")

    # Delete Gym workouts with missing performance data (weight, reps, or sets is 0/NULL)
    # Allowing weight=0 for bodyweight exercises, but reps and sets must provide value.
    # Actually user said "nullkg x null회", so let's check for NULLs explicitly first.
    
    # 1. Delete where critical fields are NULL
    c.execute("DELETE FROM workouts WHERE type = 'Gym' AND (weight IS NULL OR reps IS NULL OR sets IS NULL)")
    print(f"Deleted {c.rowcount} Gym workouts with NULL values.")
    
    # 2. Delete where critical fields are 0 (assuming valid workout needs reps/sets > 0)
    c.execute("DELETE FROM workouts WHERE type = 'Gym' AND (reps = 0 OR sets = 0)")
    print(f"Deleted {c.rowcount} Gym workouts with 0 reps/sets.")

    # Delete non-Gym workouts with no duration AND no comment
    c.execute("DELETE FROM workouts WHERE type != 'Gym' AND (duration IS NULL OR duration = 0) AND (comment IS NULL OR comment = '')")
    print(f"Deleted {c.rowcount} empty non-Gym workouts.")
    
    # Optional: Remove rows where type is NULL (if any)
    c.execute("DELETE FROM workouts WHERE type IS NULL OR type = ''")
    print(f"Deleted {c.rowcount} typeless workouts.")

    conn.commit()
    conn.close()
    print("\nDatabase cleanup complete.")

if __name__ == "__main__":
    import os
    cleanup()
