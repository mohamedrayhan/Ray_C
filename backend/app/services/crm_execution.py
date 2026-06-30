from datetime import datetime
from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.repositories.crm_execution import project_repo, project_checklist_repo, handover_signoff_repo
from app.repositories.crm_sales import order_repo
from app.repositories.crm import lead_repo, lead_note_repo
from app.repositories.auth import user_repo
from app.models.crm_sales import Project, ProjectChecklist, HandoverSignoff
from app.schemas.crm_execution import ProjectSchedule, HandoverSignoffCreate

class ProjectService:
    DEFAULT_TASKS = [
        "Cabling & Trunking",
        "Camera Mounting & Connection",
        "NVR/DVR Rack Installation",
        "Focus & Angle Alignment",
        "Remote Mobile App Configuration",
        "Client Training & System Handover"
    ]

    async def create_project_from_order(
        self, db: AsyncSession, order_id: int
    ) -> Project:
        # Create Project
        project_data = {
            "order_id": order_id,
            "status": "Scheduled"
        }
        project = await project_repo.create(db, obj_in=project_data)
        project_id = project.id
        
        # Seed standard checklists
        for task in self.DEFAULT_TASKS:
            await project_checklist_repo.create(db, obj_in={
                "project_id": project_id,
                "task_name": task,
                "is_completed": False
            })
            
        return await project_repo.get(db, id=project_id)

    async def schedule_project(
        self, db: AsyncSession, project_id: int, obj_in: ProjectSchedule, user_id: str
    ) -> Project:
        project = await project_repo.get(db, id=project_id)
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Project not found"
            )

        # Get engineer details for audit log
        engineer_name = "Assigned Engineer"
        engineer = await user_repo.get(db, id=obj_in.assigned_engineer_id)
        if engineer:
            engineer_name = engineer.name

        # Strip timezone offset from scheduled_date
        scheduled_date_naive = obj_in.scheduled_date
        if scheduled_date_naive.tzinfo is not None:
            scheduled_date_naive = scheduled_date_naive.replace(tzinfo=None)

        # Capture order_id before updating project (which commits and expires it)
        order_id = project.order_id

        # Update Project
        await project_repo.update(db, db_obj=project, obj_in={
            "assigned_engineer_id": obj_in.assigned_engineer_id,
            "scheduled_date": scheduled_date_naive,
            "status": "In Progress"
        })

        # Fetch Order details asynchronously to avoid lazy-loading crashes
        order = None
        if order_id:
            order = await order_repo.get(db, id=order_id)

        # Update Order Status to Processing
        if order:
            await order_repo.update(db, db_obj=order, obj_in={"status": "Processing"})

        # Log to Lead Notes
        if order and order.lead_id:
            formatted_date = scheduled_date_naive.strftime("%Y-%m-%d %H:%M")
            note_text = f"System: Project scheduled for deployment on {formatted_date}. Engineer Assigned: {engineer_name}."
            await lead_note_repo.create(db, obj_in={
                "lead_id": order.lead_id,
                "user_id": user_id,
                "note": note_text
            })

        return await project_repo.get(db, id=project_id)

    async def toggle_checklist_item(
        self, db: AsyncSession, project_id: int, item_id: int, user_id: str
    ) -> Project:
        item = await project_checklist_repo.get(db, id=item_id)
        if not item or item.project_id != project_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Checklist item not found"
            )

        # Toggle completion
        next_status = not item.is_completed
        completed_at = datetime.utcnow() if next_status else None
        completed_by = user_id if next_status else None

        await project_checklist_repo.update(db, db_obj=item, obj_in={
            "is_completed": next_status,
            "completed_at": completed_at,
            "completed_by_id": completed_by
        })

        # Log audit note on Lead
        project = await project_repo.get(db, id=project_id)
        order = None
        if project and project.order_id:
            order = await order_repo.get(db, id=project.order_id)

        if order and order.lead_id:
            # Get user name
            user_name = "Staff member"
            u = await user_repo.get(db, id=user_id)
            if u:
                user_name = u.name
                
            action = "completed" if next_status else "re-opened"
            note_text = f"System: Installation task '{item.task_name}' marked as {action} by {user_name}."
            await lead_note_repo.create(db, obj_in={
                "lead_id": order.lead_id,
                "user_id": user_id,
                "note": note_text
            })

        return await project_repo.get(db, id=project_id)

    async def signoff_project(
        self, db: AsyncSession, project_id: int, obj_in: HandoverSignoffCreate, user_id: str
    ) -> Project:
        project = await project_repo.get(db, id=project_id)
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Project not found"
            )

        # Capture order_id before committing Handover Signoff (which expires project)
        order_id = project.order_id

        # Upsert Handover Signoff record to handle retries safely
        from sqlalchemy import select
        result = await db.execute(
            select(HandoverSignoff).where(HandoverSignoff.project_id == project_id)
        )
        existing_signoff = result.scalar_one_or_none()

        signoff_data = obj_in.model_dump()
        signoff_data["project_id"] = project_id
        signoff_data.pop("warranty_duration_months", None)

        if existing_signoff:
            await handover_signoff_repo.update(db, db_obj=existing_signoff, obj_in=signoff_data)
        else:
            await handover_signoff_repo.create(db, obj_in=signoff_data)

        # Re-fetch project fresh to get a non-expired model instance
        project = await project_repo.get(db, id=project_id)

        # Update Project Status to Completed
        await project_repo.update(db, db_obj=project, obj_in={"status": "Completed"})

        # Fetch Order details asynchronously
        order = None
        if order_id:
            order = await order_repo.get(db, id=order_id)

        # Update Order Status to Completed
        if order:
            await order_repo.update(db, db_obj=order, obj_in={"status": "Completed"})

        # Auto-create active Warranty record for installation
        if order_id:
            from app.services.crm_service import warranty_service
            from app.schemas.crm_service import WarrantyCreate
            await warranty_service.create_warranty(db, obj_in=WarrantyCreate(
                order_id=order_id,
                duration_months=obj_in.warranty_duration_months,
                notes=f"Generated upon Project Handover. Rep: {obj_in.customer_representative_name}."
            ))

        # Log to Lead Notes
        if order and order.lead_id:
            note_text = (
                f"System: Project Handover Sign-off certificate submitted by customer representative: "
                f"{obj_in.customer_representative_name}. Satisfaction Rating: {obj_in.satisfaction_rating}/5. "
                f"Remarks: {obj_in.remarks or 'None'}."
            )
            await lead_note_repo.create(db, obj_in={
                "lead_id": order.lead_id,
                "user_id": user_id,
                "note": note_text
            })

        return await project_repo.get(db, id=project_id)

    async def add_checklist_item(
        self, db: AsyncSession, project_id: int, task_name: str, user_id: str
    ) -> Project:
        project = await project_repo.get(db, id=project_id)
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Project not found"
            )
        if project.status == "Completed":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot add tasks to a completed project"
            )

        # Capture order_id before committing to prevent lazy-loading crashes on expired objects
        order_id = project.order_id

        await project_checklist_repo.create(db, obj_in={
            "project_id": project_id,
            "task_name": task_name,
            "is_completed": False
        })

        order = None
        if order_id:
            order = await order_repo.get(db, id=order_id)

        if order and order.lead_id:
            note_text = f"System: Custom installation checklist task '{task_name}' added to the project."
            await lead_note_repo.create(db, obj_in={
                "lead_id": order.lead_id,
                "user_id": user_id,
                "note": note_text
            })

        return await project_repo.get(db, id=project_id)

    async def delete_checklist_item(
        self, db: AsyncSession, project_id: int, item_id: int, user_id: str
    ) -> Project:
        item = await project_checklist_repo.get(db, id=item_id)
        if not item or item.project_id != project_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Checklist item not found"
            )
        project = await project_repo.get(db, id=project_id)
        if project.status == "Completed":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot edit tasks of a completed project"
            )

        # Capture order_id before committing to prevent lazy-loading crashes
        order_id = project.order_id

        await project_checklist_repo.remove(db, id=item_id)

        order = None
        if order_id:
            order = await order_repo.get(db, id=order_id)

        if order and order.lead_id:
            note_text = f"System: Installation checklist task '{item.task_name}' removed from the project."
            await lead_note_repo.create(db, obj_in={
                "lead_id": order.lead_id,
                "user_id": user_id,
                "note": note_text
            })

        return await project_repo.get(db, id=project_id)

project_service = ProjectService()
