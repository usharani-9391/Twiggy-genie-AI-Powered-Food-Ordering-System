
import logging
from typing import Optional

from fastapi import APIRouter, Query, HTTPException
from app.core.database import get_db_connection

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/restaurants",
    tags=["Restaurants"]
)


@router.get("/")
def search_restaurants(
    city: Optional[str] = Query(None, max_length=100),
    cuisine: Optional[str] = Query(None, max_length=100),
    min_rating: Optional[float] = Query(None, ge=0, le=5),
    price_band: Optional[int] = Query(None, ge=1, le=4),
    open_only: bool = Query(False)
):
    connection = get_db_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    try:
        cursor = connection.cursor(dictionary=True)

        query = "SELECT * FROM restaurants WHERE 1=1"
        values = []

        if city:
            query += " AND city = %s"
            values.append(city)

        if cuisine:
            query += " AND cuisine = %s"
            values.append(cuisine)

        if min_rating is not None:
            query += " AND rating >= %s"
            values.append(min_rating)

        if price_band is not None:
            query += " AND price_band <= %s"
            values.append(price_band)

        if open_only:
            query += " AND is_open = TRUE"

        cursor.execute(query, values)
        restaurants = cursor.fetchall()

        return {
            "count": len(restaurants),
            "restaurants": restaurants
        }

    except Exception as error:
        logger.error("Restaurant search failed (%s)", type(error).__name__)
        raise HTTPException(
            status_code=500,
            detail="Unable to search restaurants"
        )

    finally:
        connection.close()
