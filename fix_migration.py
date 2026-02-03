import sqlite3

DB_FILE = 'weather_diary.db'

MAPPING = {
    'user1': '방남석',
    'user2': '이인의',
    'user3': '박동주',
    'user4': '선우두랑'
}

def fix_migration():
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    
    for old_name, new_name in MAPPING.items():
        print(f"Processing {old_name} -> {new_name}...")
        
        # Get IDs
        c.execute('SELECT id FROM users WHERE username = ?', (old_name,))
        old_user = c.fetchone()
        
        c.execute('SELECT id FROM users WHERE username = ?', (new_name,))
        new_user = c.fetchone()
        
        if old_user and new_user:
            old_id = old_user[0]
            new_id = new_user[0]
            print(f"  Both exist. Merging data from ID {old_id} to {new_id}...")
            
            # Move Diaries
            c.execute('UPDATE diaries SET user_id = ? WHERE user_id = ?', (new_id, old_id))
            print(f"  Moved diaries.")
            
            # Move Workouts
            c.execute('UPDATE workouts SET user_id = ? WHERE user_id = ?', (new_id, old_id))
            print(f"  Moved workouts.")
            
            # Delete Old User
            c.execute('DELETE FROM users WHERE id = ?', (old_id,))
            print(f"  Deleted old user '{old_name}'.")
            
        elif old_user and not new_user:
            print(f"  Only old user exists. Renaming...")
            c.execute('UPDATE users SET username = ? WHERE username = ?', (new_name, old_name))
            
        else:
            print(f"  Nothing to do for {old_name} (Old user not found).")

    conn.commit()
    conn.close()
    print("Migration fix complete.")

if __name__ == "__main__":
    fix_migration()
