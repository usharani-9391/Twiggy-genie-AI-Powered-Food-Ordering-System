
import mysql.connector
from mysql.connector import Error

def get_db_connection():
    try:
        connection = mysql.connector.connect(
            host="localhost",
            user="root",
            password="YOUR_MYSQL_PASSWORD",
            database="twiggy_genie"
        )

        if connection.is_connected():
            print("Connected to Twiggy Genie MySQL database!")
            return connection

    except Error as e:
        print("MySQL connection error:", e)
        return None