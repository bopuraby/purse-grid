import sqlite3
import os
from flask import Flask, jsonify, request, send_from_directory, session, redirect, url_for
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps

app = Flask(__name__)
app.secret_key = 'super_secret_key_for_pulse_grid_app' # Change this for production
DB_FILE = 'weather_diary.db'

def init_db():
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    
    # 1. Users Table
    c.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL
        )
    ''')
    
    # Seed Users
    default_password = 'qkdskatjr'
    users = ['admin', '방남석', '이인의', '박동주', '선우두랑', 'user5']
    for user in users:
        c.execute('SELECT id FROM users WHERE username = ?', (user,))
        if not c.fetchone():
            pw_hash = generate_password_hash(default_password)
            c.execute('INSERT INTO users (username, password_hash) VALUES (?, ?)', (user, pw_hash))
            print(f"Created user: {user}")

    # 2. Diaries Table
    c.execute('''
        CREATE TABLE IF NOT EXISTS diaries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            content TEXT NOT NULL,
            weather TEXT,
            location TEXT,
            date TEXT,
            user_id INTEGER
        )
    ''')
    
    # 3. Workouts Table
    c.execute('''
        CREATE TABLE IF NOT EXISTS workouts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            type TEXT NOT NULL,
            duration INTEGER,
            comment TEXT,
            date TEXT,
            weight REAL,
            exercise TEXT,
            reps INTEGER,
            sets INTEGER,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            user_id INTEGER
        )
    ''')
    
    # Migrations for existing tables
    # Add user_id column if not exists
    for table in ['diaries', 'workouts']:
        try:
            c.execute(f'ALTER TABLE {table} ADD COLUMN user_id INTEGER')
            print(f"Added user_id column to {table}")
        except sqlite3.OperationalError:
            pass # Column likely exists

    # Specific workflow migrations (weight, exercise, etc.)
    try:
        c.execute('ALTER TABLE workouts ADD COLUMN weight REAL')
    except sqlite3.OperationalError: pass
    try:
        c.execute('ALTER TABLE workouts ADD COLUMN exercise TEXT')
    except sqlite3.OperationalError: pass
    try:
        c.execute('ALTER TABLE workouts ADD COLUMN reps INTEGER')
    except sqlite3.OperationalError: pass
    try:
        c.execute('ALTER TABLE workouts ADD COLUMN sets INTEGER')
    except sqlite3.OperationalError: pass

    # Migrate existing data to 'admin' (user_id=1)
    # We assume admin is id 1 because we seeded it first or check it
    c.execute('SELECT id FROM users WHERE username = ?', ('admin',))
    admin_row = c.fetchone()
    if admin_row:
        admin_id = admin_row[0]
        c.execute('UPDATE diaries SET user_id = ? WHERE user_id IS NULL', (admin_id,))
        c.execute('UPDATE workouts SET user_id = ? WHERE user_id IS NULL', (admin_id,))

    conn.commit()
    conn.close()

init_db()

# --- Auth Decorator ---
def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Unauthorized'}), 401
        return f(*args, **kwargs)
    return decorated_function

# --- Routes ---

@app.route('/')
def index():
    if 'user_id' not in session:
        return redirect('/login.html')
    return send_from_directory('.', 'index.html')

@app.route('/login.html')
def login_page():
    if 'user_id' in session:
        return redirect('/')
    return send_from_directory('.', 'login.html')

@app.route('/<path:path>')
def static_files(path):
    return send_from_directory('.', path)

# --- Auth APIs ---
@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('SELECT id, password_hash FROM users WHERE username = ?', (username,))
    user = c.fetchone()
    conn.close()
    
    if user and check_password_hash(user[1], password):
        session['user_id'] = user[0]
        session['username'] = username
        return jsonify({'status': 'success', 'username': username})
    
    return jsonify({'error': 'Invalid credentials'}), 401

@app.route('/api/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'status': 'logged out'})

@app.route('/api/me', methods=['GET'])
def get_current_user():
    if 'user_id' in session:
        return jsonify({'username': session.get('username')})
    return jsonify({'error': 'Not logged in'}), 401


# --- Diary APIs ---
@app.route('/api/diaries', methods=['GET'])
@login_required
def get_diaries():
    user_id = session['user_id']
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('SELECT id, content, weather, location, date FROM diaries WHERE user_id = ? ORDER BY id DESC', (user_id,))
    rows = c.fetchall()
    conn.close()
    
    diaries = []
    for row in rows:
        diaries.append({
            'id': row[0],
            'content': row[1],
            'weather': row[2],
            'location': row[3],
            'date': row[4]
        })
    return jsonify(diaries)

@app.route('/api/diaries', methods=['POST'])
@login_required
def add_diary():
    user_id = session['user_id']
    data = request.json
    content = data.get('content')
    weather = data.get('weather')
    location = data.get('location')
    date = data.get('date')
    
    if not content:
        return jsonify({'error': 'Content is required'}), 400
        
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('INSERT INTO diaries (content, weather, location, date, user_id) VALUES (?, ?, ?, ?, ?)',
              (content, weather, location, date, user_id))
    conn.commit()
    new_id = c.lastrowid
    conn.close()
    
    return jsonify({'id': new_id, 'status': 'success'}), 201

@app.route('/api/diaries/<int:id>', methods=['DELETE'])
@login_required
def delete_diary(id):
    user_id = session['user_id']
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('DELETE FROM diaries WHERE id = ? AND user_id = ?', (id, user_id))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Deleted'})

@app.route('/api/diaries/<int:id>', methods=['PUT'])
@login_required
def update_diary(id):
    user_id = session['user_id']
    data = request.json
    content = data.get('content')
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('UPDATE diaries SET content = ? WHERE id = ? AND user_id = ?', (content, id, user_id))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Updated'})

# --- Workout APIs ---
@app.route('/api/workouts', methods=['GET'])
@login_required
def get_workouts():
    user_id = session['user_id']
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('SELECT id, type, duration, comment, date, weight, exercise, reps, sets FROM workouts WHERE user_id = ? ORDER BY created_at DESC', (user_id,))
    rows = c.fetchall()
    conn.close()
    
    workouts = []
    for row in rows:
        workouts.append({
            'id': row[0],
            'type': row[1],
            'duration': row[2],
            'comment': row[3],
            'date': row[4],
            'weight': row[5],
            'exercise': row[6],
            'reps': row[7],
            'sets': row[8]
        })
    return jsonify(workouts)

@app.route('/api/workouts', methods=['POST'])
@login_required
def add_workout():
    user_id = session['user_id']
    data = request.json
    
    if not data.get('type'):
        return jsonify({'error': 'Type is required'}), 400
        
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('''
        INSERT INTO workouts (type, duration, comment, date, weight, exercise, reps, sets, user_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (data.get('type'), data.get('duration'), data.get('comment'), data.get('date'),
          data.get('weight'), data.get('exercise'), data.get('reps'), data.get('sets'), user_id))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Saved'})

@app.route('/api/workouts/<int:id>', methods=['DELETE'])
@login_required
def delete_workout(id):
    user_id = session['user_id']
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('DELETE FROM workouts WHERE id = ? AND user_id = ?', (id, user_id))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Deleted'})

@app.route('/api/workouts/<int:id>', methods=['PUT'])
@login_required
def update_workout(id):
    user_id = session['user_id']
    data = request.json
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('''
        UPDATE workouts SET 
            weight = ?, exercise = ?, reps = ?, sets = ?, comment = ?, duration = ?
        WHERE id = ? AND user_id = ?
    ''', (data.get('weight'), data.get('exercise'), data.get('reps'), data.get('sets'), data.get('comment'), data.get('duration'), id, user_id))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Updated'})

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 8000))
    app.run(host='0.0.0.0', port=port, debug=True)
