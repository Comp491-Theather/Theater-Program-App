from datetime import datetime, timezone
from database import get_connection

def submit_application(user_id: int, audition_id: int):
    connection = get_connection()
    cursor = connection.cursor()

    try:
        # Check if the user exists
        cursor.execute(
            "SELECT id FROM users WHERE id = ?",
            (user_id,)
        )

        if cursor.fetchone() is None:
            return None, "User not found"

        # Check if the audition exists
        cursor.execute(
            "SELECT id FROM auditions WHERE id = ?",
            (audition_id,)
        )

        if cursor.fetchone() is None:
            return None, "Audition not found"

        # Check for an existing application
        cursor.execute(
            """
            SELECT id FROM applications
            WHERE user_id = ? AND audition_id = ?
            """,
            (user_id, audition_id)
        )

        if cursor.fetchone() is not None:
            return None, "You have already applied to this audition"

        # Create the application
        application_date = datetime.now(timezone.utc).isoformat()

        cursor.execute(
            """
            INSERT INTO applications
            (user_id, audition_id, application_date)
            VALUES (?, ?, ?)
            """,
            (user_id, audition_id, application_date)
        )

        application_id = cursor.lastrowid
        connection.commit()

        return application_id, None

    finally:
        connection.close()


def get_user_applications(user_id: int):
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            SELECT *
            FROM applications
            WHERE user_id = ?
            ORDER BY application_date DESC
            """,
            (user_id,)
        )

        return [dict(row) for row in cursor.fetchall()]

    finally:
        connection.close()


def update_application_status(application_id: int, status: str):
    allowed_statuses = ["pending", "accepted", "rejected"]

    if status not in allowed_statuses:
        return False

    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            UPDATE applications
            SET status = ?
            WHERE id = ?
            """,
            (status, application_id)
        )

        connection.commit()

        return cursor.rowcount > 0

    finally:
        connection.close()
