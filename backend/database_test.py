import sqlite3 

#connects to database 
connection = sqlite3.connect("theater.db")
cursor = connection.cursor()

#find test user 
cursor.execute("SELECT id FROM users WHERE email = ?", ('john.doe@example.com',))
user = cursor.fetchone()

if user:
    user_id = user[0]
    print(f"Test user found with ID: {user_id}")
else:
    print("Test user not found. Please ensure the test user exists in the database.")   
    connection.close()
    exit()
    

#test audition
cursor.execute("""SELECT id FROM auditions WHERE audition_name = ? AND audition_date = ? AND role = ? AND 
               location = ?""", ('Spring Musical', '2024-05-15', 'Lead', 'Broadway Theater'))
audition = cursor.fetchone()

if audition:
    audition_id = audition[0]
    print(f"Test audition found with ID: {audition_id}")
else:
    cursor.execute("""INSERT INTO auditions (audition_name, audition_date, role, location) VALUES 
                   (?, ?, ?, ?)""", ('Spring Musical', '2024-05-15', 'Lead', 'Broadway Theater'))
    print("Test audition not found. Please ensure the test audition exists in the database.")
    
    audition_id = cursor.lastrowid
    connection.commit()
    print(f"Test audition created with ID: {audition_id}")


#display users
cursor.execute("SELECT * FROM users")
users = cursor.fetchall()
print("\nUsers:")
for user in users:
    print(user)


#display auditions
cursor.execute("SELECT * FROM auditions")
auditions = cursor.fetchall()
print("\nAuditions:")
for audition in auditions:
    print(audition)
    
    
#test application
cursor.execute("""SELECT id FROM applications WHERE user_id = ? AND audition_id = ?""", (user_id, audition_id))
application_id = cursor.fetchone()

if application_id:
    print(f"Test application found with ID: {application_id[0]}")
else:
    cursor.execute('''INSERT INTO applications (user_id, audition_id, application_date, status)VALUES 
                   (?, ?, ?, ?)''', (user_id, audition_id, '2024-04-01', 'pending'))
    
    application_id = cursor.lastrowid
    connection.commit()
    print("\nApplication added with ID:", application_id)

    
#display applications
cursor.execute("SELECT * FROM applications")
applications = cursor.fetchall()

print("\nApplications:")

for application in applications:
    print(application)

#close the connection
connection.close()