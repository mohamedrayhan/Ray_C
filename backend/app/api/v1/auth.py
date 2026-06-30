from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.services.auth import auth_service
from app.schemas.auth import LoginRequest, Token, RefreshRequest, UserOut, UserCreate
from app.api.deps import get_current_user, PermissionChecker
from app.models.auth import User

router = APIRouter()

@router.post("/login", response_model=Token)
async def login(
    request: LoginRequest,
    db: AsyncSession = Depends(get_db)
):
    """Authenticate credentials and generate access/refresh tokens."""
    access_token, refresh_token, user = await auth_service.authenticate_user(db, request)
    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserOut.model_validate(user)
    )

@router.post("/refresh")
async def refresh(
    request: RefreshRequest,
    db: AsyncSession = Depends(get_db)
):
    """Generate new access & refresh token pair using valid refresh token."""
    access_token, refresh_token = await auth_service.refresh_access_token(
        db, request.refresh_token
    )
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer"
    }

@router.get("/me", response_model=UserOut)
async def get_me(
    current_user: User = Depends(get_current_user)
):
    """Retrieve logged-in user profile details."""
    return UserOut.model_validate(current_user)

@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def register(
    user_in: UserCreate,
    db: AsyncSession = Depends(get_db),
    # Guard endpoint: only admin users or users with user:write permission can create users
    current_user: User = Depends(PermissionChecker(["user:write"]))
):
    """Admin-only endpoint to register a new user."""
    user = await auth_service.register_user(db, user_in)
    return UserOut.model_validate(user)
