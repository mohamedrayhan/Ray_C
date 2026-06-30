import uuid
from typing import Optional, Tuple, List
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException, status
from jose import jwt
from app.core.config import settings
from app.core.security import verify_password, get_password_hash, create_access_token, create_refresh_token
from app.repositories.auth import user_repo, role_repo
from app.models.auth import User
from app.schemas.auth import UserCreate, LoginRequest

class AuthService:
    async def authenticate_user(
        self, db: AsyncSession, request: LoginRequest
    ) -> Tuple[str, str, User]:
        """Authenticate user credentials and return (access_token, refresh_token, user_object)."""
        user = await user_repo.get_by_email(db, request.email)
        if not user or not verify_password(request.password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password",
                headers={"WWW-Authenticate": "Bearer"},
            )
        
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User account is deactivated",
            )
            
        permissions = [p.name for p in user.role.permissions]
        access_token = create_access_token(
            subject=user.id,
            role=user.role.name,
            permissions=permissions
        )
        refresh_token = create_refresh_token(subject=user.id)
        
        return access_token, refresh_token, user

    async def register_user(self, db: AsyncSession, user_in: UserCreate) -> User:
        """Create a new user with hashed password."""
        existing_user = await user_repo.get_by_email(db, user_in.email)
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered",
            )
            
        role = await role_repo.get(db, user_in.role_id)
        if not role:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Role does not exist",
            )

        user_data = user_in.model_dump(exclude={"password"})
        user_data["id"] = str(uuid.uuid4())
        user_data["hashed_password"] = get_password_hash(user_in.password)

        new_user = await user_repo.create(db, obj_in=user_data)
        return new_user

    async def refresh_access_token(self, db: AsyncSession, refresh_token: str) -> Tuple[str, str]:
        """Verify refresh token and generate a new access token."""
        try:
            payload = jwt.decode(
                refresh_token, settings.JWT_SECRET, algorithms=[settings.ALGORITHM]
            )
            token_type = payload.get("type")
            user_id = payload.get("sub")
            if token_type != "refresh" or not user_id:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid refresh token",
                )
        except jwt.JWTError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired refresh token",
            )

        user = await user_repo.get_by_id(db, user_id)
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found or deactivated",
            )

        permissions = [p.name for p in user.role.permissions]
        new_access_token = create_access_token(
            subject=user.id,
            role=user.role.name,
            permissions=permissions
        )
        new_refresh_token = create_refresh_token(subject=user.id)
        
        return new_access_token, new_refresh_token

auth_service = AuthService()
