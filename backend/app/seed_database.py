
import json
import logging
from pathlib import Path

from app.core.database import get_db_connection


logger = logging.getLogger(__name__)


def find_dataset_file(filename):
    """Find the official dataset JSON file inside the project."""
    project_root = Path(__file__).resolve().parents[2]

    matches = list(project_root.glob(f"dataset/**/{filename}"))

    if not matches:
        raise FileNotFoundError(
            f"Could not find {filename} inside the dataset folder"
        )

    return matches[0]


def load_json(filename):
    file_path = find_dataset_file(filename)

    with open(file_path, "r", encoding="utf-8") as file:
        data = json.load(file)

    # Handle either a JSON list or a dictionary containing the list
    if isinstance(data, dict):
        for key in ["restaurants", "dishes", "data"]:
            if key in data and isinstance(data[key], list):
                return data[key]

    return data


def create_tables(cursor):
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS restaurants (
            id VARCHAR(10) PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            city VARCHAR(100),
            cuisine VARCHAR(100),
            description TEXT,
            lat DECIMAL(10, 7),
            lng DECIMAL(10, 7),
            rating DECIMAL(3, 2),
            open_hours TEXT,
            is_open BOOLEAN,
            price_band INT
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS dishes (
            id VARCHAR(10) PRIMARY KEY,
            restaurant_id VARCHAR(10) NOT NULL,
            name VARCHAR(255) NOT NULL,
            veg_type VARCHAR(20),
            jain_friendly BOOLEAN,
            spice_level INT,
            allergens TEXT,
            price DECIMAL(10, 2),
            prep_minutes INT,
            rating DECIMAL(3, 2),

            FOREIGN KEY (restaurant_id)
            REFERENCES restaurants(id)
        )
    """)

    print("Tables created successfully!")


def seed_restaurants(cursor, restaurants):
    sql = """
        INSERT INTO restaurants (
            id, name, city, cuisine, description,
            lat, lng, rating, open_hours, is_open, price_band
        )
        VALUES (
            %s, %s, %s, %s, %s,
            %s, %s, %s, %s, %s, %s
        )
        ON DUPLICATE KEY UPDATE
            name = VALUES(name),
            city = VALUES(city),
            cuisine = VALUES(cuisine),
            description = VALUES(description),
            lat = VALUES(lat),
            lng = VALUES(lng),
            rating = VALUES(rating),
            open_hours = VALUES(open_hours),
            is_open = VALUES(is_open),
            price_band = VALUES(price_band)
    """

    values = []

    for r in restaurants:
        open_hours = r.get("open_hours")

        if isinstance(open_hours, (dict, list)):
            open_hours = json.dumps(open_hours)

        values.append((
            r["id"],
            r["name"],
            r.get("city"),
            r.get("cuisine"),
            r.get("description"),
            r.get("lat"),
            r.get("lng"),
            r.get("rating"),
            open_hours,
            r.get("is_open"),
            r.get("price_band")
        ))

    cursor.executemany(sql, values)
    print(f"Imported {len(values)} restaurants")


def seed_dishes(cursor, dishes):
    sql = """
        INSERT INTO dishes (
            id, restaurant_id, name, veg_type,
            jain_friendly, spice_level, allergens,
            price, prep_minutes, rating
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
            restaurant_id = VALUES(restaurant_id),
            name = VALUES(name),
            veg_type = VALUES(veg_type),
            jain_friendly = VALUES(jain_friendly),
            spice_level = VALUES(spice_level),
            allergens = VALUES(allergens),
            price = VALUES(price),
            prep_minutes = VALUES(prep_minutes),
            rating = VALUES(rating)
    """

    values = []

    for d in dishes:
        allergens = d.get("allergens", [])

        if isinstance(allergens, list):
            allergens = json.dumps(allergens)
        elif allergens is None:
            allergens = "[]"

        values.append((
            d["id"],
            d["restaurant_id"],
            d["name"],
            d.get("veg_type"),
            d.get("jain_friendly"),
            d.get("spice_level"),
            allergens,
            d.get("price"),
            d.get("prep_minutes"),
            d.get("rating")
        ))

    cursor.executemany(sql, values)
    print(f"Imported {len(values)} dishes")


def main():
    connection = get_db_connection()

    if connection is None:
        print("Database connection failed!")
        return

    cursor = None
    try:
        cursor = connection.cursor()

        restaurants = load_json("restaurants.json")
        dishes = load_json("dishes.json")

        create_tables(cursor)

        seed_restaurants(cursor, restaurants)
        seed_dishes(cursor, dishes)

        connection.commit()

        print("\nDataset import completed successfully!")
        print(f"Total restaurants: {len(restaurants)}")
        print(f"Total dishes: {len(dishes)}")

    except Exception as error:
        connection.rollback()
        logger.error("Dataset import failed (%s)", type(error).__name__)

    finally:
        if cursor:
            cursor.close()
        connection.close()


if __name__ == "__main__":
    main()
