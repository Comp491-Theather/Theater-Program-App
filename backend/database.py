import sqlite3 
from pathlib import Path

#get location of the current file
BASE_DIR = Path(__file__).resolve().parent

#locate existing database file
DATABASE_PATH = BASE_DIR / "theater.db"

#creates reusable database connection 
def get_connection():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row  # This allows us to access columns by name
    connection.execute("PRAGMA foreign_keys = ON;")
    return connection

#creates the database and tables if they don't exist
def initialize_database():
    connection = get_connection()
    cursor = connection.cursor()
    

    #USERS TABLE
    cursor.execute('''CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    age INTEGER NOT NULL,
    location TEXT,
    acting_skill INTEGER,
    vocal_skill INTEGER,
    role_interests TEXT,
    UNIQUE(name, age, location)
)
    ''')

    #AUDITIONS TABLE
    cursor.execute('''CREATE TABLE IF NOT EXISTS auditions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    audition_name TEXT NOT NULL,
    audition_date TEXT NOT NULL,
    role TEXT NOT NULL, 
    location TEXT,
    role_type TEXT,
    required_skills TEXT DEFAULT '[]',
    application_deadline TEXT,
    event_id INTEGER REFERENCES events(id),
    UNIQUE(audition_name, audition_date, role, location)
)
    ''')
    
    existing_columns = {
        row["name"]
        for row in cursor.execute("PRAGMA table_info(auditions)").fetchall()
    }

    new_columns = {
        "role_type": "TEXT",
        "required_skills": "TEXT DEFAULT '[]'",
        "application_deadline": "TEXT",
        "event_id": "INTEGER REFERENCES events(id)",
    }

    for column_name, column_type in new_columns.items():
        if column_name not in existing_columns:
            cursor.execute(
                f"ALTER TABLE auditions ADD COLUMN {column_name} {column_type}"
            )

    #APPLICATIONS TABLE
    cursor.execute('''CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    audition_id INTEGER NOT NULL,
    application_date TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    UNIQUE(user_id, audition_id),
    FOREIGN KEY (user_id) REFERENCES users (id),
    FOREIGN KEY (audition_id) REFERENCES auditions (id)
)
    ''')

    #SKILLS TABLE
    cursor.execute('''CREATE TABLE IF NOT EXISTS skills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    skill_name TEXT NOT NULL,
    skill_level INTEGER NOT NULL,
    UNIQUE(user_id, skill_name),
    FOREIGN KEY (user_id) REFERENCES users (id)
)
    ''')

    #ROLES TABLE
    cursor.execute('''CREATE TABLE IF NOT EXISTS roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role_name TEXT NOT NULL,
    description TEXT,
    required_skills TEXT,
    UNIQUE(role_name)
)
    ''')

    #AUDITION_ROLES TABLE (links auditions and roles)
    cursor.execute('''CREATE TABLE IF NOT EXISTS audition_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    audition_id INTEGER NOT NULL,
    role_id INTEGER NOT NULL,
    UNIQUE(audition_id, role_id),
    FOREIGN KEY (audition_id) REFERENCES auditions (id),
    FOREIGN KEY (role_id) REFERENCES roles (id)
)
    ''')

    #SAVED_AUDITIONS TABLE (links users and auditions they saved)
    cursor.execute('''CREATE TABLE IF NOT EXISTS saved_auditions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    audition_id INTEGER NOT NULL,
    UNIQUE(user_id, audition_id),
    FOREIGN KEY (user_id) REFERENCES users (id),
    FOREIGN KEY (audition_id) REFERENCES auditions (id)
)
    ''')
    
    #EVENTS TABLE
    cursor.execute('''CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    event_type TEXT NOT NULL,
    location TEXT,
    genre TEXT,
    starts_at TEXT NOT NULL,
    venue_name TEXT,
    lat REAL NOT NULL,
    lon REAL NOT NULL,
    description TEXT,
    is_paid INTEGER DEFAULT 0,
    image_url TEXT,
    created_at TEXT NOT NULL
)
    ''')

    #prevents duplicate users 
    cursor.execute('''CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users (email)''')
    cursor.execute('''CREATE UNIQUE INDEX IF NOT EXISTS idx_auditions_unique ON auditions (audition_name, audition_date, role, location)''')
    cursor.execute('''CREATE UNIQUE INDEX IF NOT EXISTS idx_applications_unique ON applications (user_id, audition_id)''')
    cursor.execute('''CREATE UNIQUE INDEX IF NOT EXISTS idx_saved_auditions_unique ON saved_auditions (user_id, audition_id)''')
    cursor.execute('''CREATE UNIQUE INDEX IF NOT EXISTS idx_roles_unique ON roles (role_name)''')
    cursor.execute('''CREATE UNIQUE INDEX IF NOT EXISTS idx_skills_unique ON skills (user_id, skill_name)''')
    cursor.execute('''CREATE UNIQUE INDEX IF NOT EXISTS idx_audition_roles_unique ON audition_roles (audition_id, role_id)''')

    # Add image_url to existing events tables
    cursor.execute("PRAGMA table_info(events)")
    columns = [column[1] for column in cursor.fetchall()]

    if "image_url" not in columns:
        cursor.execute("ALTER TABLE events ADD COLUMN image_url TEXT")

    # Identify sample events separately from user-created events
    if "is_sample" not in columns:
        cursor.execute(
            "ALTER TABLE events ADD COLUMN is_sample INTEGER NOT NULL DEFAULT 0"
        )

    #save changes and close connection
    # Profile pictures (added in December). Older databases don't have the column yet.
    user_columns = {row[1] for row in cursor.execute("PRAGMA table_info(users)")}
    if "avatar_url" not in user_columns:
        cursor.execute("ALTER TABLE users ADD COLUMN avatar_url TEXT")

    connection.commit()
    connection.close()

#run database initialization when the module is imported
if __name__ == "__main__":
    initialize_database()
    print("Database initialized successfully.")