from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List
from app.core.database import get_db
from app.api.deps import PermissionChecker, get_current_user
from app.models.auth import User
from app.services.crm import customer_service
from app.repositories.crm import customer_repo
from app.schemas.crm import CustomerCreate, CustomerUpdate, CustomerOut

router = APIRouter()

@router.post("/", response_model=CustomerOut, status_code=status.HTTP_201_CREATED)
async def create_customer(
    obj_in: CustomerCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["customer:write"]))
):
    """Create a new customer profile and sub-contacts."""
    return await customer_service.create_customer(db, obj_in)

@router.get("/", response_model=List[CustomerOut])
async def list_customers(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["customer:read"]))
):
    """Retrieve all customers."""
    return await customer_repo.get_multi(db, skip=skip, limit=limit)

@router.get("/{customer_id}", response_model=CustomerOut)
async def get_customer(
    customer_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["customer:read"]))
):
    """Retrieve customer profile by ID."""
    return await customer_repo.get(db, id=customer_id)

@router.put("/{customer_id}", response_model=CustomerOut)
async def update_customer(
    customer_id: str,
    obj_in: CustomerUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["customer:write"]))
):
    """Update details of an existing customer."""
    return await customer_service.update_customer(db, customer_id, obj_in)

@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_customer(
    customer_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["customer:write"]))
):
    """Deletes a customer profile."""
    await customer_repo.remove(db, id=customer_id)
    return None
