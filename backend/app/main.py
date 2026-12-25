

import logging
from typing import Optional

from app.api.auth import router as auth_router
from fastapi import FastAPI, Query, HTTPException, Depends, Path, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.core.dependencies import get_current_user
from app.core.database import get_db_connection

logger = logging.getLogger(__name__)

app = FastAPI(
    title="Twiggy Genie API",
    description="AI-Powered Food Ordering Agent Backend",
    version="1.0.0"
)
app.include_router(auth_router)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    _request: Request,
    exc: RequestValidationError,
):
    safe_errors = [
        {
            key: value
            for key, value in error.items()
            if key not in {"input", "ctx"}
        }
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": safe_errors})


# ---------------- HOME ----------------

@app.get("/")
def home():
    return {
        "message": "Welcome to Twiggy Genie Backend!",
        "status": "Running"
    }


# ---------------- HEALTH CHECK ----------------

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "Twiggy Genie"
    }


# ---------------- SEARCH RESTAURANTS ----------------

@app.get("/api/restaurants")
def search_restaurants(
    city: Optional[str] = Query(None, max_length=100),
    cuisine: Optional[str] = Query(None, max_length=100),
    min_rating: Optional[float] = Query(None, ge=0, le=5),
    max_price_band: Optional[int] = Query(None, ge=1, le=4)
):
    connection = get_db_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = None

    try:
        cursor = connection.cursor(dictionary=True)

        query = "SELECT * FROM restaurants WHERE 1=1"
        params = []

        if city:
            query += " AND city = %s"
            params.append(city)

        if cuisine:
            query += " AND cuisine = %s"
            params.append(cuisine)

        if min_rating is not None:
            query += " AND rating >= %s"
            params.append(min_rating)

        if max_price_band is not None:
            query += " AND price_band <= %s"
            params.append(max_price_band)

        cursor.execute(query, params)
        restaurants = cursor.fetchall()

        return {
            "count": len(restaurants),
            "restaurants": restaurants
        }

    finally:
        if cursor:
            cursor.close()
        connection.close()


# ---------------- GET RESTAURANT MENU ----------------

@app.get("/api/restaurants/{restaurant_id}/menu")
def get_restaurant_menu(
    restaurant_id: str = Path(..., min_length=1, max_length=10)
):

    connection = get_db_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = None

    try:
        cursor = connection.cursor(dictionary=True)

        # Check whether the restaurant exists
        cursor.execute(
            "SELECT id, name FROM restaurants WHERE id = %s",
            (restaurant_id,)
        )

        restaurant = cursor.fetchone()

        if restaurant is None:
            raise HTTPException(
                status_code=404,
                detail="Restaurant not found"
            )

        # Retrieve restaurant dishes
        query = """
            SELECT
                id,
                restaurant_id,
                name,
                veg_type,
                jain_friendly,
                spice_level,
                allergens,
                price,
                prep_minutes,
                rating
            FROM dishes
            WHERE restaurant_id = %s
            ORDER BY rating DESC
        """

        cursor.execute(query, (restaurant_id,))
        dishes = cursor.fetchall()

        return {
            "restaurant_id": restaurant_id,
            "restaurant_name": restaurant["name"],
            "count": len(dishes),
            "menu": dishes
        }

    finally:
        if cursor:
            cursor.close()
        connection.close()


import json


# ---------------- DIETARY & ALLERGEN FILTERS ----------------

@app.get("/api/restaurants/{restaurant_id}/menu/filter")
def filter_restaurant_menu(
    restaurant_id: str = Path(..., min_length=1, max_length=10),
    veg_type: Optional[str] = Query(None, max_length=20),
    jain_friendly: Optional[bool] = None,
    max_price: Optional[float] = Query(None, ge=0, le=99999999.99),
    max_spice_level: Optional[int] = Query(None, ge=0, le=5),
    exclude_allergens: Optional[str] = Query(None, max_length=500)
):
    connection = get_db_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = None

    try:
        cursor = connection.cursor(dictionary=True)

        cursor.execute(
            "SELECT id, name FROM restaurants WHERE id = %s",
            (restaurant_id,)
        )

        restaurant = cursor.fetchone()

        if restaurant is None:
            raise HTTPException(
                status_code=404,
                detail="Restaurant not found"
            )

        query = """
            SELECT *
            FROM dishes
            WHERE restaurant_id = %s
        """

        params = [restaurant_id]

        if veg_type:
            query += " AND veg_type = %s"
            params.append(veg_type.lower())

        if jain_friendly is True:
            query += " AND jain_friendly = 1"

        if max_price is not None:
            query += " AND price <= %s"
            params.append(max_price)

        if max_spice_level is not None:
            query += " AND spice_level <= %s"
            params.append(max_spice_level)

        cursor.execute(query, params)
        dishes = cursor.fetchall()

        # Parse allergen data and exclude dishes
        excluded = []

        if exclude_allergens:
            excluded = [
                allergen.strip().lower().rstrip("s")
                for allergen in exclude_allergens.split(",")
            ]

        safe_dishes = []

        for dish in dishes:
            allergens = dish.get("allergens", "[]")

            if allergens is None or allergens == "":
                allergens = []
            elif isinstance(allergens, str):
                try:
                    allergens = json.loads(allergens)
                except json.JSONDecodeError:
                    logger.error(
                        "Invalid allergens data for dish %s",
                        dish.get("id")
                    )
                    raise HTTPException(
                        status_code=500,
                        detail="Menu data is invalid"
                    )

            if not isinstance(allergens, list) or any(
                not isinstance(allergen, str) for allergen in allergens
            ):
                logger.error("Invalid allergens data for dish %s", dish.get("id"))
                raise HTTPException(
                    status_code=500,
                    detail="Menu data is invalid"
                )

            dish["allergens"] = allergens

            if any(
                allergen in allergens
                for allergen in excluded
            ):
                continue

            safe_dishes.append(dish)

        return {
            "restaurant_id": restaurant_id,
            "restaurant_name": restaurant["name"],
            "count": len(safe_dishes),
            "filters": {
                "veg_type": veg_type,
                "jain_friendly": jain_friendly,
                "max_price": max_price,
                "max_spice_level": max_spice_level,
                "excluded_allergens": excluded
            },
            "menu": safe_dishes
        }

    finally:
        if cursor:
            cursor.close()
        connection.close()


# ---------------- ADD TO CART ----------------

class AddToCartRequest(BaseModel):
    restaurant_id: str = Field(min_length=1, max_length=10)
    dish_id: str = Field(min_length=1, max_length=10)
    quantity: int = Field(default=1, ge=1, le=100)


@app.post("/api/cart/add")
def add_to_cart(
    request: AddToCartRequest,
    current_user: str = Depends(get_current_user)
):
    connection = get_db_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = None

    try:
        cursor = connection.cursor(dictionary=True)
        connection.start_transaction()

        # Verify dish belongs to selected restaurant
        cursor.execute(
            """
            SELECT id, restaurant_id, name, price
            FROM dishes
            WHERE id = %s AND restaurant_id = %s
            """,
            (request.dish_id, request.restaurant_id)
        )

        dish = cursor.fetchone()

        if dish is None:
            raise HTTPException(
                status_code=404,
                detail="Dish not found in this restaurant"
            )

        if dish["price"] is None or dish["price"] < 0:
            raise HTTPException(
                status_code=409,
                detail="Dish price is unavailable"
            )

        cursor.execute(
            """
            SELECT quantity
            FROM cart_items
            WHERE user_id = %s AND dish_id = %s
            FOR UPDATE
            """,
            (current_user, request.dish_id)
        )
        existing_item = cursor.fetchone()

        if existing_item is not None:
            new_quantity = existing_item["quantity"] + request.quantity
            if new_quantity > 100:
                raise HTTPException(
                    status_code=409,
                    detail="Cart quantity cannot exceed 100"
                )

            cursor.execute(
                """
                UPDATE cart_items
                SET quantity = %s
                WHERE user_id = %s AND dish_id = %s
                """,
                (new_quantity, current_user, request.dish_id)
            )
        else:
            cursor.execute(
                """
                INSERT INTO cart_items
                    (user_id, restaurant_id, dish_id, quantity)
                VALUES (%s, %s, %s, %s)
                """,
                (
                    current_user,
                    request.restaurant_id,
                    request.dish_id,
                    request.quantity
                )
            )

        connection.commit()

        return {
            "message": "Dish added to cart successfully",
            "dish_name": dish["name"],
            "quantity_added": request.quantity,
            "price": dish["price"]
        }

    except HTTPException:
        connection.rollback()
        raise

    except Exception as error:
        connection.rollback()
        logger.error("Add-to-cart failed (%s)", type(error).__name__)
        raise HTTPException(status_code=500, detail="Unable to add dish to cart")

    finally:
        if cursor:
            cursor.close()
        connection.close()

@app.get("/api/cart/{user_id}")
def view_cart(
    user_id: str = Path(..., min_length=1, max_length=100),
    current_user: str = Depends(get_current_user)
):
    if user_id != current_user:
        raise HTTPException(
            status_code=403,
            detail="You cannot access another user's cart"
        )

    connection = get_db_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = None

    try:
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT
                c.user_id,
                c.restaurant_id,
                c.dish_id,
                d.name AS dish_name,
                d.price,
                c.quantity,
                (d.price * c.quantity) AS subtotal,
                r.name AS restaurant_name
            FROM cart_items c
            JOIN dishes d ON c.dish_id = d.id
            JOIN restaurants r ON c.restaurant_id = r.id
            WHERE c.user_id = %s
            """,
            (current_user,)
        )

        cart_items = cursor.fetchall()

        if any(
            item["price"] is None
            or item["price"] < 0
            or item["quantity"] is None
            or not 1 <= item["quantity"] <= 100
            for item in cart_items
        ):
            raise HTTPException(
                status_code=409,
                detail="Cart contains invalid item data"
            )

        total_amount = sum(
            float(item["subtotal"]) for item in cart_items
        )

        return {
            "user_id": current_user,
            "items": cart_items,
            "total_amount": total_amount,
            "total_items": len(cart_items)
        }

    except HTTPException:
        raise

    except Exception as error:
        logger.error("Cart retrieval failed (%s)", type(error).__name__)
        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve cart"
        )

    finally:
        if cursor:
            cursor.close()
        connection.close()

class UpdateCartRequest(BaseModel):
    dish_id: str = Field(min_length=1, max_length=10)
    quantity: int = Field(ge=1, le=100)


@app.put("/api/cart/update")
def update_cart(
    request: UpdateCartRequest,
    current_user: str = Depends(get_current_user)
):

    connection = get_db_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = None

    try:
        cursor = connection.cursor(dictionary=True)
        connection.start_transaction()

        cursor.execute(
            """
            SELECT id
            FROM cart_items
            WHERE user_id = %s AND dish_id = %s
            """,
            (current_user, request.dish_id)
        )

        item = cursor.fetchone()

        if item is None:
            raise HTTPException(
                status_code=404,
                detail="Dish not found in cart"
            )

        cursor.execute(
            """
            UPDATE cart_items
            SET quantity = %s
            WHERE user_id = %s AND dish_id = %s
            """,
            (
                request.quantity,
                current_user,
                request.dish_id
            )
        )

        connection.commit()

        return {
            "message": "Cart quantity updated successfully",
            "user_id": current_user,
            "dish_id": request.dish_id,
            "updated_quantity": request.quantity
        }

    except HTTPException:
        connection.rollback()
        raise

    except Exception as error:
        connection.rollback()
        logger.error("Cart update failed (%s)", type(error).__name__)
        raise HTTPException(status_code=500, detail="Unable to update cart")

    finally:
        if cursor:
            cursor.close()

        connection.close()

class RemoveFromCartRequest(BaseModel):
    dish_id: str = Field(min_length=1, max_length=10)

@app.delete("/api/cart/remove")
def remove_from_cart(
    request: RemoveFromCartRequest,
    current_user: str = Depends(get_current_user)
):

    connection = get_db_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = None

    try:
        cursor = connection.cursor()
        connection.start_transaction()

        cursor.execute(
            """
            DELETE FROM cart_items
            WHERE user_id = %s AND dish_id = %s
            """,
            (current_user, request.dish_id)
        )

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Dish not found in cart"
            )

        connection.commit()

        return {
            "message": "Dish removed from cart successfully",
            "user_id": current_user,
            "dish_id": request.dish_id
        }

    except HTTPException:
        connection.rollback()
        raise

    except Exception as error:
        connection.rollback()
        logger.error("Cart removal failed (%s)", type(error).__name__)
        raise HTTPException(status_code=500, detail="Unable to remove dish from cart")

    finally:
        if cursor:
            cursor.close()

        connection.close()

from datetime import datetime, timedelta
import uuid


@app.post("/api/orders/preview/{user_id}")
def preview_order(
    user_id: str = Path(..., min_length=1, max_length=100),
    current_user: str = Depends(get_current_user),
):
    if user_id != current_user:
        raise HTTPException(
            status_code=403,
            detail="You cannot preview another user's cart"
        )

    connection = get_db_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = None

    try:
        cursor = connection.cursor(dictionary=True)
        connection.start_transaction()

        cursor.execute(
            """
            SELECT
                c.restaurant_id,
                r.name AS restaurant_name,
                r.is_open,
                c.dish_id,
                d.name AS dish_name,
                d.price,
                c.quantity,
                (d.price * c.quantity) AS subtotal
            FROM cart_items c
            JOIN restaurants r ON c.restaurant_id = r.id
            JOIN dishes d ON c.dish_id = d.id
            WHERE c.user_id = %s
            """,
            (user_id,)
        )

        cart_items = cursor.fetchall()

        if not cart_items:
            raise HTTPException(
                status_code=400,
                detail="Cart is empty"
            )

        if any(
            item["price"] is None
            or item["price"] < 0
            or item["quantity"] is None
            or not 1 <= item["quantity"] <= 100
            for item in cart_items
        ):
            raise HTTPException(
                status_code=409,
                detail="Cart contains invalid item data"
            )

        restaurant_ids = set(
            item["restaurant_id"] for item in cart_items
        )

        if len(restaurant_ids) > 1:
            raise HTTPException(
                status_code=400,
                detail="Cart contains dishes from multiple restaurants"
            )

        if not cart_items[0]["is_open"]:
            raise HTTPException(
                status_code=400,
                detail="Restaurant is currently closed"
            )

        total_amount = sum(
            item["subtotal"] for item in cart_items
        )

        order_id = str(uuid.uuid4())
        confirmation_id = str(uuid.uuid4())

        expires_at = datetime.now() + timedelta(minutes=10)

        cursor.execute(
            """
            INSERT INTO orders (
                order_id,
                user_id,
                restaurant_id,
                total_amount,
                order_status,
                confirmation_id,
                confirmation_expires_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (
                order_id,
                user_id,
                cart_items[0]["restaurant_id"],
                total_amount,
                "PENDING_CONFIRMATION",
                confirmation_id,
                expires_at
            )
        )

        connection.commit()

        for item in cart_items:
            item.pop("is_open", None)

        return {
            "message": "Order preview generated successfully",
            "order_id": order_id,
            "user_id": user_id,
            "restaurant_id": cart_items[0]["restaurant_id"],
            "restaurant_name": cart_items[0]["restaurant_name"],
            "cart_items": cart_items,
            "total_amount": total_amount,
            "confirmation_id": confirmation_id,
            "expires_at": expires_at.isoformat(),
            "confirmation_required": True
        }

    except HTTPException:
        connection.rollback()
        raise

    except Exception as error:
        connection.rollback()
        logger.error("Order preview failed (%s)", type(error).__name__)
        raise HTTPException(status_code=500, detail="Unable to preview order")

    finally:
        if cursor:
            cursor.close()

        connection.close()

class PlaceOrderRequest(BaseModel):
    user_id: str = Field(min_length=1, max_length=100)
    confirmation_id: str = Field(min_length=1, max_length=100)


@app.post("/api/orders/place")
def place_order(
    request: PlaceOrderRequest,
    current_user: str = Depends(get_current_user),
):
    if request.user_id != current_user:
        raise HTTPException(
            status_code=403,
            detail="You cannot place another user's order"
        )

    connection = get_db_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = None

    try:
        cursor = connection.cursor(dictionary=True)

        connection.start_transaction()

        cursor.execute(
            """
            SELECT *
            FROM orders
            WHERE user_id = %s
              AND confirmation_id = %s
            FOR UPDATE
            """,
            (current_user, request.confirmation_id)
        )

        order = cursor.fetchone()

        if order is None:
            raise HTTPException(
                status_code=404,
                detail="Invalid confirmation ID"
            )

        if order["order_status"] != "PENDING_CONFIRMATION":
            raise HTTPException(
                status_code=400,
                detail="Order is already processed"
            )

        if order["confirmation_expires_at"] is None:
            raise HTTPException(
                status_code=409,
                detail="Order confirmation is invalid. Preview your order again."
            )

        if order["confirmation_expires_at"] <= datetime.now():
            cursor.execute(
                """
                UPDATE orders
                SET order_status = 'EXPIRED'
                WHERE order_id = %s
                """,
                (order["order_id"],)
            )

            connection.commit()

            raise HTTPException(
                status_code=400,
                detail="Confirmation ID has expired. Preview your order again."
            )

        cursor.execute(
            """
            SELECT
                c.dish_id,
                d.name,
                d.price,
                c.quantity
            FROM cart_items c
            JOIN dishes d ON c.dish_id = d.id
            WHERE c.user_id = %s
              AND c.restaurant_id = %s
            """,
            (current_user, order["restaurant_id"])
        )

        items = cursor.fetchall()

        if not items:
            raise HTTPException(
                status_code=400,
                detail="Cart is empty"
            )

        if any(
            item["price"] is None
            or item["price"] < 0
            or item["quantity"] is None
            or not 1 <= item["quantity"] <= 100
            for item in items
        ):
            raise HTTPException(
                status_code=409,
                detail="Cart contains invalid item data"
            )

        current_total = sum(
            item["price"] * item["quantity"]
            for item in items
        )

        if current_total != order["total_amount"]:
            raise HTTPException(
                status_code=400,
                detail="Cart changed after preview. Please preview again."
            )

        cursor.execute(
            """
            SELECT is_open
            FROM restaurants
            WHERE id = %s
            """,
            (order["restaurant_id"],)
        )

        restaurant = cursor.fetchone()

        if restaurant is None or not restaurant["is_open"]:
            raise HTTPException(
                status_code=400,
                detail="Restaurant is currently closed"
            )

        for item in items:
            cursor.execute(
                """
                INSERT INTO order_items (
                    order_id,
                    dish_id,
                    dish_name,
                    quantity,
                    price,
                    subtotal
                )
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (
                    order["order_id"],
                    item["dish_id"],
                    item["name"],
                    item["quantity"],
                    item["price"],
                    item["price"] * item["quantity"]
                )
            )

        cursor.execute(
            """
            UPDATE orders
            SET order_status = 'PLACED'
            WHERE order_id = %s
            """,
            (order["order_id"],)
        )

        cursor.execute(
            """
            DELETE FROM cart_items
            WHERE user_id = %s
            """,
            (current_user,)
        )

        connection.commit()

        return {
            "message": "Order placed successfully",
            "order_id": order["order_id"],
            "user_id": current_user,
            "total_amount": float(order["total_amount"]),
            "order_status": "PLACED"
        }

    except HTTPException:
        if connection:
            connection.rollback()
        raise

    except Exception as error:
        if connection:
            connection.rollback()

        logger.error("Order placement failed (%s)", type(error).__name__)
        raise HTTPException(
            status_code=500,
            detail="Unable to place order"
        )

    finally:
        if cursor:
            cursor.close()

        connection.close()

@app.get("/api/orders/track/{order_id}")
def track_order(
    order_id: str = Path(..., min_length=1, max_length=50),
    current_user: str = Depends(get_current_user),
):

    connection = get_db_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = None

    try:
        cursor = connection.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT
                o.order_id,
                o.user_id,
                o.total_amount,
                o.order_status,
                o.created_at,
                r.name AS restaurant_name
            FROM orders o
            JOIN restaurants r ON o.restaurant_id = r.id
            WHERE o.order_id = %s
              AND o.user_id = %s
            """,
            (order_id, current_user)
        )

        order = cursor.fetchone()

        if order is None:
            raise HTTPException(
                status_code=404,
                detail="Order not found"
            )

        cursor.execute(
            """
            SELECT
                dish_id,
                dish_name,
                quantity,
                price,
                subtotal
            FROM order_items
            WHERE order_id = %s
            """,
            (order_id,)
        )

        items = cursor.fetchall()

        return {
            "order_details": order,
            "ordered_items": items
        }

    finally:
        if cursor:
            cursor.close()

        connection.close()

@app.delete("/api/orders/cancel/{order_id}")
def cancel_order(
    order_id: str = Path(..., min_length=1, max_length=50),
    user_id: str = Query(..., min_length=1, max_length=100),
    current_user: str = Depends(get_current_user),
):
    if user_id != current_user:
        raise HTTPException(
            status_code=403,
            detail="You cannot cancel another user's order"
        )

    connection = get_db_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = None

    try:
        cursor = connection.cursor(dictionary=True)

        connection.start_transaction()

        cursor.execute(
            """
            SELECT order_id, order_status
            FROM orders
            WHERE order_id = %s AND user_id = %s
            FOR UPDATE
            """,
            (order_id, current_user)
        )

        order = cursor.fetchone()

        if order is None:
            raise HTTPException(
                status_code=404,
                detail="Order not found"
            )

        if order["order_status"] not in ["PLACED", "ACCEPTED"]:
            raise HTTPException(
                status_code=400,
                detail=f"Order cannot be cancelled. Current status: {order['order_status']}"
            )

        cursor.execute(
            """
            UPDATE orders
            SET order_status = 'CANCELLED'
            WHERE order_id = %s
            """,
            (order_id,)
        )

        connection.commit()

        return {
            "message": "Order cancelled successfully",
            "order_id": order_id,
            "user_id": current_user,
            "order_status": "CANCELLED"
        }

    except HTTPException:
        connection.rollback()
        raise

    except Exception as error:
        connection.rollback()

        logger.error("Order cancellation failed (%s)", type(error).__name__)
        raise HTTPException(
            status_code=500,
            detail="Unable to cancel order"
        )

    finally:
        if cursor:
            cursor.close()

        connection.close()

@app.put("/api/orders/simulate/{order_id}")
def simulate_order_status(
    order_id: str = Path(..., min_length=1, max_length=50),
    current_user: str = Depends(get_current_user),
):

    connection = get_db_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = None

    try:
        cursor = connection.cursor(dictionary=True)

        connection.start_transaction()

        cursor.execute(
            """
            SELECT order_id, order_status
            FROM orders
            WHERE order_id = %s AND user_id = %s
            FOR UPDATE
            """,
            (order_id, current_user)
        )

        order = cursor.fetchone()

        if order is None:
            raise HTTPException(
                status_code=404,
                detail="Order not found"
            )

        status_flow = [
            "PLACED",
            "ACCEPTED",
            "PREPARING",
            "OUT_FOR_DELIVERY",
            "DELIVERED"
        ]

        current_status = order["order_status"]

        if current_status == "CANCELLED":
            raise HTTPException(
                status_code=400,
                detail="Cancelled orders cannot be simulated"
            )

        if current_status not in status_flow:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot simulate order with status: {current_status}"
            )

        current_index = status_flow.index(current_status)

        if current_index == len(status_flow) - 1:
            connection.commit()

            return {
                "message": "Order has already been delivered",
                "order_id": order_id,
                "order_status": current_status
            }

        new_status = status_flow[current_index + 1]

        cursor.execute(
            """
            UPDATE orders
            SET order_status = %s
            WHERE order_id = %s
            """,
            (new_status, order_id)
        )

        connection.commit()

        return {
            "message": "Order status updated successfully",
            "order_id": order_id,
            "previous_status": current_status,
            "current_status": new_status
        }

    except HTTPException:
        connection.rollback()
        raise

    except Exception as error:
        connection.rollback()

        logger.error("Order simulation failed (%s)", type(error).__name__)
        raise HTTPException(
            status_code=500,
            detail="Unable to simulate order status"
        )

    finally:
        if cursor:
            cursor.close()

        connection.close()