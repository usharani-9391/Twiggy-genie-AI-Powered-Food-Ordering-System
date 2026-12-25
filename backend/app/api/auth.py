
import json
import logging
import uuid

from fastapi import APIRouter, HTTPException
from mysql.connector import IntegrityError

from app.core.database import get_db_connection
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token
)
from app.schemas.auth import (
    UserSignup,
    UserLogin,
    UserResponse,
    TokenResponse
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
logger = logging.getLogger(__name__)

@router.post("/signup", response_model=UserResponse)
def signup(user: UserSignup):
    connection = get_db_connection()

    if connection is None:
        raise HTTPException(status_code=500, detail="Database connection failed")

    cursor = None

    try:
        cursor = connection.cursor(dictionary=True)
        connection.start_transaction()
        user_id = "U" + uuid.uuid4().hex[:12]
        hashed_password = hash_password(user.password)

        cursor.execute(
            """
            INSERT INTO users
            (user_id, name, email, password_hash, phone, city, default_budget)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (
                user_id,
                user.name,
                user.email,
                hashed_password,
                user.phone,
                user.city,
                user.default_budget
            )
        )

        cursor.execute(
            """
            INSERT INTO user_preferences (user_id, diet, allergens)
            VALUES (%s, %s, %s)
            """,
            (user_id, "veg", json.dumps([]))
        )

        connection.commit()

        return UserResponse(
            user_id=user_id,
            name=user.name,
            email=user.email,
            phone=user.phone,
            city=user.city,
            default_budget=user.default_budget
        )

    except IntegrityError:
        connection.rollback()
        raise HTTPException(status_code=409, detail="Email already registered")

    except Exception as error:
        connection.rollback()
        logger.error("Signup failed (%s)", type(error).__name__)
        raise HTTPException(status_code=500, detail="Signup failed")

    finally:
        if cursor:
            cursor.close()
        connection.close()

@router.post("/login", response_model=TokenResponse)
def login(user: UserLogin):
    connection = get_db_connection()

    if connection is None:
        raise HTTPException(status_code=500, detail="Database connection failed")

    cursor = None

    try:
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            "SELECT * FROM users WHERE email = %s",
            (user.email,)
        )

        existing_user = cursor.fetchone()

        if not existing_user:
            raise HTTPException(status_code=401, detail="Invalid email or password")

        if not verify_password(
            user.password,
            existing_user["password_hash"]
        ):
            raise HTTPException(status_code=401, detail="Invalid email or password")

        access_token = create_access_token({
            "sub": existing_user["user_id"]
        })

        return TokenResponse(access_token=access_token)

    except HTTPException:
        raise

    except Exception as error:
        logger.error("Login failed (%s)", type(error).__name__)
        raise HTTPException(status_code=500, detail="Login failed")

    finally:
        if cursor:
            cursor.close()
        connection.close()