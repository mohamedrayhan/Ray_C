from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.deps import get_current_user, PermissionChecker
from app.models.auth import User
from app.schemas.crm_execution import ProjectOut, ProjectSchedule, HandoverSignoffCreate, ChecklistItemCreate
from app.services.crm_execution import project_service
from app.repositories.crm_execution import project_repo

router = APIRouter()

@router.get("/projects/", response_model=List[ProjectOut])
async def get_projects(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["lead:read"]))
):
    """Retrieve all execution installation projects."""
    return await project_repo.get_all_projects(db)

@router.put("/projects/{project_id}/schedule/", response_model=ProjectOut)
async def schedule_project(
    project_id: int,
    obj_in: ProjectSchedule,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Assign field engineers and set dispatch timelines for a project."""
    return await project_service.schedule_project(db, project_id, obj_in, current_user.id)

@router.post("/projects/{project_id}/checklist/{item_id}/toggle/", response_model=ProjectOut)
async def toggle_checklist_item(
    project_id: int,
    item_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Check off or re-open specific CCTV installation checklist tasks."""
    return await project_service.toggle_checklist_item(db, project_id, item_id, current_user.id)

@router.post("/projects/{project_id}/signoff/", response_model=ProjectOut)
async def signoff_project(
    project_id: int,
    obj_in: HandoverSignoffCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Submit digital handover signatures and complete the project execution."""
    return await project_service.signoff_project(db, project_id, obj_in, current_user.id)

@router.post("/projects/{project_id}/checklist/", response_model=ProjectOut)
async def add_checklist_item(
    project_id: int,
    obj_in: ChecklistItemCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Add a custom checklist task to the project's installation checklist."""
    return await project_service.add_checklist_item(db, project_id, obj_in.task_name, current_user.id)

@router.delete("/projects/{project_id}/checklist/{item_id}/", response_model=ProjectOut)
async def delete_checklist_item(
    project_id: int,
    item_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a checklist task from the project's installation checklist."""
    return await project_service.delete_checklist_item(db, project_id, item_id, current_user.id)
