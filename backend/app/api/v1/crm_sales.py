from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.deps import get_current_user, PermissionChecker
from app.models.auth import User
from app.schemas.crm_sales import (
    AppointmentCreate, AppointmentUpdate, AppointmentOut,
    SiteSurveyCreate, SiteSurveyUpdate, SiteSurveyOut,
    ProposalCreate, ProposalUpdate, ProposalOut,
    OrderCreate, OrderUpdate, OrderOut
)
from app.services.crm_sales import appointment_service, site_survey_service, proposal_service, order_service
from app.repositories.crm_sales import appointment_repo, site_survey_repo, proposal_repo, order_repo

router = APIRouter()

# --- Appointments Endpoints ---

@router.get("/appointments/", response_model=List[AppointmentOut])
async def get_appointments(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["lead:read"]))
):
    """Retrieve all scheduled appointments."""
    return await appointment_repo.get_all_appointments(db)

@router.post("/appointments/", response_model=AppointmentOut, status_code=status.HTTP_201_CREATED)
async def create_appointment(
    obj_in: AppointmentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Schedule a new client appointment (call / meeting)."""
    return await appointment_service.create_appointment(db, obj_in, current_user.id)

@router.put("/appointments/{appointment_id}/", response_model=AppointmentOut)
async def update_appointment(
    appointment_id: int,
    obj_in: AppointmentUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Modify details or change status of scheduled appointments."""
    return await appointment_service.update_appointment(db, appointment_id, obj_in, current_user.id)


# --- Site Surveys Endpoints ---

@router.get("/surveys/", response_model=List[SiteSurveyOut])
async def get_surveys(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["lead:read"]))
):
    """Retrieve all site surveys."""
    return await site_survey_repo.get_all_surveys(db)

@router.post("/surveys/", response_model=SiteSurveyOut, status_code=status.HTTP_201_CREATED)
async def create_survey(
    obj_in: SiteSurveyCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Log details of a completed site survey inspection."""
    return await site_survey_service.create_survey(db, obj_in, current_user.id)

@router.put("/surveys/{survey_id}/", response_model=SiteSurveyOut)
async def update_survey(
    survey_id: int,
    obj_in: SiteSurveyUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Modify site survey details or reassign technician."""
    survey = await site_survey_repo.get(db, id=survey_id)
    if not survey:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Site survey not found"
        )
    update_data = obj_in.model_dump(exclude_unset=True)
    return await site_survey_repo.update(db, db_obj=survey, obj_in=update_data)


# --- Proposals Endpoints ---

@router.get("/proposals/", response_model=List[ProposalOut])
async def get_proposals(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["lead:read"]))
):
    """Retrieve all proposals."""
    return await proposal_repo.get_all_proposals(db)

@router.get("/proposals/{proposal_id}/", response_model=ProposalOut)
async def get_proposal(
    proposal_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["lead:read"]))
):
    """Retrieve a single detailed proposal by ID."""
    proposal = await proposal_repo.get(db, id=proposal_id)
    if not proposal:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Proposal not found"
        )
    return proposal

@router.post("/proposals/", response_model=ProposalOut, status_code=status.HTTP_201_CREATED)
async def create_proposal(
    obj_in: ProposalCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Draft a new client proposal quote transactionally."""
    return await proposal_service.create_proposal(db, obj_in, current_user.id)

@router.post("/proposals/{proposal_id}/revision/", response_model=ProposalOut, status_code=status.HTTP_201_CREATED)
async def create_proposal_revision(
    proposal_id: int,
    obj_in: ProposalCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Clone and increment the revision version for an existing proposal."""
    return await proposal_service.create_revision(db, proposal_id, obj_in, current_user.id)

@router.put("/proposals/{proposal_id}/", response_model=ProposalOut)
async def update_proposal_status(
    proposal_id: int,
    obj_in: ProposalUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Accept, reject, or revise proposal status."""
    proposal = await proposal_repo.get(db, proposal_id)
    if not proposal:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Proposal not found"
        )
    return await proposal_repo.update(db, db_obj=proposal, obj_in=obj_in.model_dump(exclude_unset=True))


# --- Orders Endpoints ---

@router.get("/orders/", response_model=List[OrderOut])
async def get_orders(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["lead:read"]))
):
    """Retrieve all confirmed contract orders."""
    return await order_repo.get_all_orders(db)

@router.post("/orders/", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
async def confirm_order(
    obj_in: OrderCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Close deal, accept proposal, and convert lead to active Won Order."""
    return await order_service.confirm_order(db, obj_in, current_user.id)

@router.put("/orders/{order_id}/", response_model=OrderOut)
async def update_order_status(
    order_id: int,
    obj_in: OrderUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update active contract order status."""
    order = await order_repo.get(db, order_id)
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found"
        )
    
    # Update order status
    updated = await order_repo.update(db, db_obj=order, obj_in=obj_in.model_dump(exclude_unset=True))
    
    # Re-fetch selectin relations
    return await order_repo.get(db, id=updated.id)
