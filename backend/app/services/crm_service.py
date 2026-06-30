from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.repositories.crm_service import warranty_repo, complaint_repo
from app.repositories.crm_sales import order_repo
from app.repositories.crm import lead_note_repo, lead_repo
from app.repositories.auth import user_repo
from app.models.crm_sales import Warranty, Complaint
from app.schemas.crm_service import ComplaintCreate, ComplaintAssign, ComplaintResolve, WarrantyCreate

class WarrantyService:
    async def create_warranty(
        self, db: AsyncSession, obj_in: WarrantyCreate
    ) -> Warranty:
        order = await order_repo.get(db, id=obj_in.order_id)
        if not order:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Order not found"
            )

        start_date = datetime.utcnow()
        # Estimate end date based on month count
        end_date = start_date + timedelta(days=obj_in.duration_months * 30.437)

        warranty_data = {
            "order_id": obj_in.order_id,
            "start_date": start_date,
            "end_date": end_date,
            "status": "Active",
            "notes": obj_in.notes
        }
        
        # Check if already exists (prevent duplicate key constraint violation)
        from sqlalchemy import select
        result = await db.execute(
            select(Warranty).where(Warranty.order_id == obj_in.order_id)
        )
        existing = result.scalar_one_or_none()
        if existing:
            return await warranty_repo.update(db, db_obj=existing, obj_in=warranty_data)
        
        return await warranty_repo.create(db, obj_in=warranty_data)

class ComplaintService:
    async def create_complaint(
        self, db: AsyncSession, obj_in: ComplaintCreate, user_id: str
    ) -> Complaint:
        complaint_data = obj_in.model_dump()
        complaint_data["status"] = "Open"
        complaint = await complaint_repo.create(db, obj_in=complaint_data)
        
        # Capture ID early before commits expire the object state
        complaint_id = complaint.id

        # Log to Lead notes if customer has an active lead
        # Find lead associated with customer
        from sqlalchemy import select
        from app.models.crm import Lead
        result = await db.execute(
            select(Lead).where(Lead.customer_id == obj_in.customer_id).order_by(Lead.updated_at.desc())
        )
        lead = result.scalars().first()
        if lead:
            note_text = f"System: New Customer Complaint logged. Title: '{obj_in.title}'. Priority: {obj_in.priority}."
            await lead_note_repo.create(db, obj_in={
                "lead_id": lead.id,
                "user_id": user_id,
                "note": note_text
            })
            
        return await complaint_repo.get(db, id=complaint_id)

    async def assign_complaint(
        self, db: AsyncSession, complaint_id: int, obj_in: ComplaintAssign, user_id: str
    ) -> Complaint:
        complaint = await complaint_repo.get(db, id=complaint_id)
        if not complaint:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Complaint not found"
            )

        engineer_name = "Assigned Engineer"
        engineer = await user_repo.get(db, id=obj_in.assigned_engineer_id)
        if engineer:
            engineer_name = engineer.name

        # Capture properties before update commits/expires the model
        c_customer_id = complaint.customer_id
        c_title = complaint.title
        c_priority = complaint.priority

        # Update status
        await complaint_repo.update(db, db_obj=complaint, obj_in={
            "assigned_engineer_id": obj_in.assigned_engineer_id,
            "status": "Assigned"
        })

        # Log note
        from sqlalchemy import select
        from app.models.crm import Lead
        result = await db.execute(
            select(Lead).where(Lead.customer_id == c_customer_id).order_by(Lead.updated_at.desc())
        )
        lead = result.scalars().first()
        if lead:
            note_text = f"System: Complaint ticket '{c_title}' assigned to field engineer: {engineer_name}."
            await lead_note_repo.create(db, obj_in={
                "lead_id": lead.id,
                "user_id": user_id,
                "note": note_text
            })

        # Trigger notification to engineer
        from app.services.crm_notifications import notification_service
        await notification_service.create_notification(
            db,
            user_id=obj_in.assigned_engineer_id,
            title="New Support Ticket Assigned",
            message=f"You have been assigned a support ticket: '{c_title}' (Priority: {c_priority}).",
            type_str="Complaint"
        )

        return await complaint_repo.get(db, id=complaint_id)

    async def resolve_complaint(
        self, db: AsyncSession, complaint_id: int, obj_in: ComplaintResolve, user_id: str
    ) -> Complaint:
        complaint = await complaint_repo.get(db, id=complaint_id)
        if not complaint:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Complaint not found"
            )

        # Update status to Resolved
        await complaint_repo.update(db, db_obj=complaint, obj_in={
            "status": "Resolved",
            "resolution_notes": obj_in.resolution_notes,
            "hardware_replaced": obj_in.hardware_replaced
        })

        # Log note
        from sqlalchemy import select
        from app.models.crm import Lead
        result = await db.execute(
            select(Lead).where(Lead.customer_id == complaint.customer_id).order_by(Lead.updated_at.desc())
        )
        lead = result.scalars().first()
        if lead:
            note_text = (
                f"System: Complaint ticket '{complaint.title}' marked as RESOLVED. "
                f"Hardware Replaced: {'Yes' if obj_in.hardware_replaced else 'No'}. "
                f"Findings: {obj_in.resolution_notes}."
            )
            await lead_note_repo.create(db, obj_in={
                "lead_id": lead.id,
                "user_id": user_id,
                "note": note_text
            })

        return await complaint_repo.get(db, id=complaint_id)

warranty_service = WarrantyService()
complaint_service = ComplaintService()
