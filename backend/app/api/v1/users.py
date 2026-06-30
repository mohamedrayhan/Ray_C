from fastapi import APIRouter, Depends, status, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
from app.core.database import get_db
from app.api.deps import PermissionChecker
from app.models.auth import User
from app.repositories.auth import user_repo, role_repo
from app.schemas.auth import UserOut, UserCreate, RoleOut
from app.services.auth import auth_service

router = APIRouter()

@router.get("/", response_model=List[UserOut])
async def list_users(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["user:read"]))
):
    """Retrieve all users inside the system."""
    return await user_repo.get_multi(db, skip=skip, limit=limit)

@router.post("/", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def create_user(
    obj_in: UserCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["user:write"]))
):
    """Create a new user account with role assignment."""
    return await auth_service.register_user(db, obj_in)

@router.put("/{user_id}", response_model=UserOut)
async def update_user_details(
    user_id: str,
    name: Optional[str] = None,
    is_active: Optional[bool] = None,
    role_id: Optional[int] = None,
    profile_picture: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["user:write"]))
):
    """Update profile and permissions of an existing user."""
    user = await user_repo.get(db, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )
    
    update_data = {}
    if name is not None:
        update_data["name"] = name
    if is_active is not None:
        update_data["is_active"] = is_active
    if role_id is not None:
        # Check if role exists
        role = await role_repo.get(db, role_id)
        if not role:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Role does not exist",
            )
        update_data["role_id"] = role_id
    if profile_picture is not None:
        update_data["profile_picture"] = profile_picture

    updated_user = await user_repo.update(db, db_obj=user, obj_in=update_data)
    return updated_user

@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["user:delete"]))
):
    """Remove user from database."""
    await user_repo.remove(db, id=user_id)
    return None

@router.get("/roles", response_model=List[RoleOut])
async def list_roles(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["user:read"]))
):
    """Fetch all roles to populate dropdown configurations."""
    return await role_repo.get_multi(db)
