import uuid
from typing import List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException, status
from app.repositories.crm import customer_repo, contact_repo, lead_repo, lead_note_repo, lead_source_repo
from app.models.crm import Customer, Contact, Lead, LeadNote
from app.schemas.crm import CustomerCreate, CustomerUpdate, LeadCreate, LeadUpdate, LeadNoteCreate

class CustomerService:
    async def create_customer(self, db: AsyncSession, obj_in: CustomerCreate) -> Customer:
        """Create a customer and their sub-contacts transactionally."""
        existing = await customer_repo.get_by_email(db, obj_in.email)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Customer email already exists",
            )
        
        customer_id = str(uuid.uuid4())
        customer_data = obj_in.model_dump(exclude={"contacts"})
        customer_data["id"] = customer_id
        
        # Create Customer
        customer = await customer_repo.create(db, obj_in=customer_data)
        
        # Create Contacts
        for contact_in in obj_in.contacts:
            contact_data = contact_in.model_dump()
            contact_data["customer_id"] = customer_id
            await contact_repo.create(db, obj_in=contact_data)
            
        await db.commit()
        await db.refresh(customer)
        return customer

    async def update_customer(
        self, db: AsyncSession, customer_id: str, obj_in: CustomerUpdate
    ) -> Customer:
        customer = await customer_repo.get(db, customer_id)
        if not customer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Customer not found",
            )
        update_data = obj_in.model_dump(exclude_unset=True)
        return await customer_repo.update(db, db_obj=customer, obj_in=update_data)

class LeadService:
    async def create_lead(
        self, db: AsyncSession, obj_in: LeadCreate, owner_id: str
    ) -> Lead:
        """Create a new lead. Supports inline customer creation if new_customer is specified."""
        customer_id = obj_in.customer_id
        
        # Create customer inline if requested
        if obj_in.new_customer:
            cust_service = CustomerService()
            customer = await cust_service.create_customer(db, obj_in.new_customer)
            customer_id = customer.id
            
        lead_data = obj_in.model_dump(exclude={"new_customer", "customer_id"})
        lead_data["customer_id"] = customer_id
        lead_data["owner_id"] = owner_id
        
        # Verify Lead Source
        source = await lead_source_repo.get(db, obj_in.source_id)
        if not source:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid Lead Source ID",
            )
            
        lead = await lead_repo.create(db, obj_in=lead_data)
        return lead

    async def update_lead(
        self, db: AsyncSession, lead_id: int, obj_in: LeadUpdate, user_id: str
    ) -> Lead:
        lead = await lead_repo.get(db, lead_id)
        if not lead:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Lead not found",
            )
        
        old_assigned = lead.owner_id
        old_status = lead.status
        update_data = obj_in.model_dump(exclude_unset=True)
        await lead_repo.update(db, db_obj=lead, obj_in=update_data)

        # Trigger notification if assignment changed
        new_assigned = update_data.get("owner_id")
        if new_assigned and new_assigned != old_assigned:
            from app.services.crm_notifications import notification_service
            await notification_service.create_notification(
                db,
                user_id=new_assigned,
                title="New Lead Assigned",
                message=f"You have been assigned a new lead: '{lead.title}'.",
                type_str="Lead"
            )
        
        # Check if status has changed
        if "status" in update_data and update_data["status"] != old_status:
            # Create an automatic audit note
            note_text = f"Status advanced from '{old_status}' to '{update_data['status']}'."
            note_data = {
                "lead_id": lead_id,
                "user_id": user_id,
                "note": note_text
            }
            await lead_note_repo.create(db, obj_in=note_data)
            
        # Re-fetch detailed lead with selectin loads to prevent serialization lazy-loading exceptions
        return await lead_repo.get(db, id=lead_id)

    async def add_note(
        self, db: AsyncSession, lead_id: int, user_id: str, note_in: LeadNoteCreate
    ) -> LeadNote:
        lead = await lead_repo.get(db, lead_id)
        if not lead:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Lead not found",
            )
        note_data = {
            "lead_id": lead_id,
            "user_id": user_id,
            "note": note_in.note
        }
        return await lead_note_repo.create(db, obj_in=note_data)

customer_service = CustomerService()
lead_service = LeadService()
