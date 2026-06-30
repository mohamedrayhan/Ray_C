from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List
from app.core.database import get_db
from app.api.deps import PermissionChecker, get_current_user
from app.models.auth import User
from app.services.crm import lead_service
from app.repositories.crm import lead_repo, lead_source_repo
from app.schemas.crm import LeadCreate, LeadUpdate, LeadOut, LeadSourceOut, LeadNoteCreate, LeadNoteOut

router = APIRouter()

@router.post("/", response_model=LeadOut, status_code=status.HTTP_201_CREATED)
async def create_lead(
    obj_in: LeadCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new lead (optionally creating customer details inline)."""
    return await lead_service.create_lead(db, obj_in, owner_id=current_user.id)

@router.get("/", response_model=List[LeadOut])
async def list_leads(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["lead:read"]))
):
    """List all leads."""
    return await lead_repo.get_multi(db, skip=skip, limit=limit)

@router.get("/sources", response_model=List[LeadSourceOut])
async def list_lead_sources(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all pre-seeded lead source options."""
    return await lead_source_repo.get_all_sources(db)

@router.get("/{lead_id}", response_model=LeadOut)
async def get_lead(
    lead_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["lead:read"]))
):
    """Retrieve detailed lead log by ID."""
    return await lead_repo.get(db, id=lead_id)

@router.put("/{lead_id}", response_model=LeadOut)
async def update_lead(
    lead_id: int,
    obj_in: LeadUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["lead:write"]))
):
    """Update lead status or assignment."""
    return await lead_service.update_lead(db, lead_id, obj_in, current_user.id)

@router.post("/{lead_id}/notes", response_model=LeadNoteOut, status_code=status.HTTP_201_CREATED)
async def add_lead_note(
    lead_id: int,
    note_in: LeadNoteCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Appends an interaction log note to the lead."""
    return await lead_service.add_note(db, lead_id, user_id=current_user.id, note_in=note_in)
