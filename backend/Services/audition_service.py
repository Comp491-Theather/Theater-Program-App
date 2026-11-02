import json
from datetime import date, timedelta

from database import get_connection, initialize_database


def seed_auditions():
    initialize_database()

    today = date.today()

    auditions = [
        ("Hamlet", 30, "Hamlet", "Los Angeles", "Lead",
         ["acting", "dramatic acting"], 14),
        ("The Lion King", 45, "Simba", "Los Angeles", "Lead",
         ["acting", "singing", "dancing"], 21),
        ("Romeo and Juliet", 35, "Juliet", "Glendale", "Lead",
         ["acting", "classical theater"], 18),
        ("Chicago", 50, "Ensemble", "Burbank", "Ensemble",
         ["singing", "dancing"], 25),
        ("Our Town", 40, "Stage Manager", "Pasadena", "Supporting",
         ["acting", "public speaking"], 20),
        ("Wicked", 60, "Ensemble", "Hollywood", "Ensemble",
         ["singing", "dancing", "acting"], 30),
        ("A Midsummer Night's Dream", 28, "Puck", "Los Angeles", "Supporting",
         ["acting", "comedy", "movement"], 12),
        ("Hairspray", 55, "Tracy", "Glendale", "Lead",
         ["singing", "dancing", "acting"], 27),
    ]

    connection = get_connection()

    try:
        for name, audition_days, role, location, role_type, skills, deadline_days in auditions:
            connection.execute(
                """
                INSERT OR IGNORE INTO auditions (
                    audition_name,
                    audition_date,
                    role,
                    location,
                    role_type,
                    required_skills,
                    application_deadline
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    name,
                    (today + timedelta(days=audition_days)).isoformat(),
                    role,
                    location,
                    role_type,
                    json.dumps(skills),
                    (today + timedelta(days=deadline_days)).isoformat(),
                ),
            )

        connection.commit()
    finally:
        connection.close()


if __name__ == "__main__":
    seed_auditions()
    print("Audition seed data added successfully.")
