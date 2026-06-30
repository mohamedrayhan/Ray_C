from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.deps import get_current_user, PermissionChecker
from app.models.auth import User
from app.schemas.crm_service import ComplaintOut, ComplaintCreate, ComplaintAssign, ComplaintResolve, WarrantyOut
from app.services.crm_service import complaint_service
from app.repositories.crm_service import complaint_repo, warranty_repo

router = APIRouter()

@router.get("/warranties/", response_model=List[WarrantyOut])
async def get_warranties(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["lead:read"]))
):
    """Retrieve all logged system warranties."""
    return await warranty_repo.get_all_warranties(db)

@router.get("/complaints/", response_model=List[ComplaintOut])
async def get_complaints(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve all logged client support ticket complaints."""
    # Technicians only see their assignments; managers see all
    role_name = current_user.role.name if current_user.role else "Technician"
    if role_name in ["Admin", "Manager", "Support Executive", "Sales Executive"]:
        return await complaint_repo.get_all_complaints(db)
    return await complaint_repo.get_complaints_by_engineer(db, current_user.id)

@router.post("/complaints/", response_model=ComplaintOut, status_code=status.HTTP_201_CREATED)
async def log_complaint(
    obj_in: ComplaintCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Log a new customer support complaint ticket."""
    return await complaint_service.create_complaint(db, obj_in, current_user.id)

@router.put("/complaints/{complaint_id}/assign/", response_model=ComplaintOut)
async def assign_complaint(
    complaint_id: int,
    obj_in: ComplaintAssign,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Assign service engineers and dispatch to resolving complaints."""
    return await complaint_service.assign_complaint(db, complaint_id, obj_in, current_user.id)

@router.put("/complaints/{complaint_id}/resolve/", response_model=ComplaintOut)
async def resolve_complaint(
    complaint_id: int,
    obj_in: ComplaintResolve,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Log engineer findings, set hardware replacement, and close ticket."""
    return await complaint_service.resolve_complaint(db, complaint_id, obj_in, current_user.id)
