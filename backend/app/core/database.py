import logging

import mysql.connector
from mysql.connector import Error

from app.core.config import DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USER


logger = logging.getLogger(__name__)


def get_db_connection():
    try:
        connection = mysql.connector.connect(
            host=DB_HOST,
            user=DB_USER,
            password=DB_PASSWORD,
            database=DB_NAME,
            port=DB_PORT,
        )

        if connection.is_connected():
            return connection

        connection.close()
        logger.error("MySQL connection did not establish")
    except Error as error:
        logger.error(
            "MySQL connection failed (errno=%s, sqlstate=%s)",
            error.errno,
            error.sqlstate,
        )

    return None
