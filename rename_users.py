import sqlite3

DB_FILE = 'weather_diary.db'

# Mapping: Old -> New
MAPPING = {
    'user1': '방남석',
    'user2': '이인의',
    'user3': '박동주',
    'user4': '선우두랑'
}

def rename_users():
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    
    for old_name, new_name in MAPPING.items():
        # Check if old user exists
        c.execute('SELECT id FROM users WHERE username = ?', (old_name,))
        row = c.fetchone()
        
        if row:
            try:
                c.execute('UPDATE users SET username = ? WHERE username = ?', (new_name, old_name))
                print(f"Renamed '{old_name}' -> '{new_name}'")
            except sqlite3.IntegrityError:
                print(f"Error: Username '{new_name}' already exists. Skipping '{old_name}'.")
        else:
            print(f"User '{old_name}' not found. Checking if already renamed...")
            c.execute('SELECT id FROM users WHERE username = ?', (new_name,))
            if c.fetchone():
                 print(f"User '{new_name}' already exists.")
            else:
                 print(f"Warning: Neither '{old_name}' nor '{new_name}' found.")

    conn.commit()
    conn.close()

if __name__ == "__main__":
    rename_users()
