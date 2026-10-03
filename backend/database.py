import sqlite3 

#creates a database and its connection 
connection = sqlite3.connect("theater.db") 
cursor = connection.cursor()

#creates user table
cursor.execute('''CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    age INTEGER NOT NULL,
    location TEXT,
    acting_skill INTEGER,
    vocal_skill INTEGER,
    role_interests TEXT
)
    ''')

#creates auditions table
cursor.execute('''CREATE TABLE IF NOT EXISTS auditions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    audition_name TEXT NOT NULL,
    audition_date TEXT NOT NULL,
    role TEXT NOT NULL,
    location TEXT
)
    ''')

#creates applications table
cursor.execute('''CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    audition_id INTEGER NOT NULL,
    application_date TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    FOREIGN KEY (user_id) REFERENCES users (id),
    FOREIGN KEY (audition_id) REFERENCES auditions (id)
)
    ''')

#creates skills table
cursor.execute('''CREATE TABLE IF NOT EXISTS skills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    skill_name TEXT NOT NULL,
    skill_level INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users (id)
)
    ''')

#creates roles table
cursor.execute('''CREATE TABLE IF NOT EXISTS roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role_name TEXT NOT NULL,
    description TEXT,
    required_skills TEXT
)
    ''')

#creates/ connects auditions to roles table
cursor.execute('''CREATE TABLE IF NOT EXISTS audition_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    audition_id INTEGER NOT NULL,
    role_id INTEGER NOT NULL,
    FOREIGN KEY (audition_id) REFERENCES auditions (id),
    FOREIGN KEY (role_id) REFERENCES roles (id)
)
    ''')

#creates saved auditions table
cursor.execute('''CREATE TABLE IF NOT EXISTS saved_auditions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    audition_id INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users (id),
    FOREIGN KEY (audition_id) REFERENCES auditions (id)
)
    ''')

connection.commit()
print("All tables created successfully.")
connection.close()