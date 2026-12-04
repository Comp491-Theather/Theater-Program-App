import json
from datetime import UTC, datetime, timedelta

from database import get_connection, initialize_database


def seed_auditions():
    initialize_database()

    now = datetime.now(UTC)

    auditions = [
        ("Hamlet", 30, "Hamlet", "Los Angeles", "Lead",
         ["acting", "dramatic acting"], 14,
         "drama", 34.0522, -118.2437),

        ("The Lion King", 45, "Simba", "Los Angeles", "Lead",
         ["acting", "singing", "dancing"], 21,
         "musical", 34.0522, -118.2437),

        ("Romeo and Juliet", 35, "Juliet", "Glendale", "Lead",
         ["acting", "classical theater"], 18,
         "drama", 34.1425, -118.2551),

        ("Chicago", 50, "Ensemble", "Burbank", "Ensemble",
         ["singing", "dancing"], 25,
         "musical", 34.1808, -118.3090),

        ("Our Town", 21, "Stage Manager", "Los Angeles", "Supporting",
         ["acting", "public speaking"], 20,
         "drama", 34.0407, -118.2468),

        ("Wicked", 60, "Ensemble", "Hollywood", "Ensemble",
         ["singing", "dancing", "acting"], 30,
         "musical", 34.1016, -118.3267),

        ("A Midsummer Night's Dream", 28, "Puck", "Los Angeles",
         "Supporting", ["acting", "comedy", "movement"], 12,
         "comedy", 34.0522, -118.2437),

        ("Hairspray", 55, "Tracy", "Glendale", "Lead",
         ["singing", "dancing", "acting"], 27,
         "musical", 34.1425, -118.2551),
    ]

    connection = get_connection()

    try:
        connection.execute("BEGIN IMMEDIATE")

        for (
            name, audition_days, role, location, role_type,
            skills, deadline_days, genre, lat, lon
        ) in auditions:

            title = f"{name} - Auditions"
            starts_at = (now + timedelta(days=audition_days)).isoformat()
            venue = f"{location} Theater"

            # Find the corresponding sample event.
            existing_event = connection.execute(
                """
                SELECT id, starts_at FROM events
                WHERE title = ? AND is_sample = 1
                """,
                (title,),
            ).fetchone()

            if existing_event:
                event_id = existing_event["id"]

                if name == "Our Town":
                    starts_at = existing_event["starts_at"]
                else:
                    connection.execute(
                        """
                        UPDATE events
                        SET starts_at = ?
                        WHERE id = ?
                        """,
                        (starts_at, event_id),
                    )

            else:
                cursor = connection.execute(
                    """
                    INSERT INTO events (
                        title, description, event_type,
                        genre, starts_at, venue_name,
                        lat, lon, is_paid, created_at,
                        is_sample
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        title,
                        "Sample audition for demonstration.",
                        "audition",
                        genre,
                        starts_at,
                        venue,
                        lat,
                        lon,
                        0,
                        now.isoformat(),
                        1,
                    ),
                )

                event_id = cursor.lastrowid

            audition_date = datetime.fromisoformat(
                starts_at
            ).date().isoformat()

            deadline = (
                now + timedelta(days=deadline_days)
            ).date().isoformat()

            # Find an existing linked sample audition role.
            
            existing_role = connection.execute(
                """
                SELECT id FROM auditions
                WHERE event_id = ? AND role = ?
                """,
                (event_id, role),
            ).fetchone()

            # Reuse legacy AUD-19 sample records when possible.
            if existing_role is None:
                legacy_location = (
                    "Pasadena" if name == "Our Town" else location
                )

                legacy_days = (
                    40 if name == "Our Town" else audition_days
                )

                existing_role = connection.execute(
                    """
                    SELECT id FROM auditions
                    WHERE event_id IS NULL
                      AND audition_name = ?
                      AND role = ?
                      AND location = ?
                      AND role_type = ?
                      AND required_skills = ?
                      AND julianday(audition_date)
                          - julianday(application_deadline) = ?
                    ORDER BY id
                    LIMIT 1
                    """,
                    (
                        name,
                        role,
                        legacy_location,
                        role_type,
                        json.dumps(skills),
                        legacy_days - deadline_days,
                    ),
                ).fetchone()

            # Check whether the refreshed values already exist.
            conflicting_role = connection.execute(
                """
                SELECT id, event_id FROM auditions
                WHERE audition_name = ?
                  AND audition_date = ?
                  AND role = ?
                  AND location = ?
                """,
                (name, audition_date, role, location),
            ).fetchone()

            if conflicting_role:
                if existing_role is None:
                    # Do not overwrite an unidentified audition.
                    continue

                elif conflicting_role["id"] != existing_role["id"]:
                    # Preserve both records without violating uniqueness.
                    connection.execute(
                        """
                        UPDATE auditions
                        SET event_id = ?
                        WHERE id = ?
                        """,
                        (event_id, existing_role["id"]),
                    )
                    continue

            if existing_role:
                connection.execute(
                    """
                    UPDATE auditions
                    SET audition_date = ?,
                        location = ?,
                        role_type = ?,
                        required_skills = ?,
                        application_deadline = ?,
                        event_id = ?
                    WHERE id = ?
                    """,
                    (
                        audition_date,
                        location,
                        role_type,
                        json.dumps(skills),
                        deadline,
                        event_id,
                        existing_role["id"],
                    ),
                )

            else:
                connection.execute(
                    """
                    INSERT INTO auditions (
                        audition_name,
                        audition_date,
                        role,
                        location,
                        role_type,
                        required_skills,
                        application_deadline,
                        event_id
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        name,
                        audition_date,
                        role,
                        location,
                        role_type,
                        json.dumps(skills),
                        deadline,
                        event_id,
                    ),
                )

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()


if __name__ == "__main__":
    seed_auditions()
    print("Audition sample events and roles added successfully.")