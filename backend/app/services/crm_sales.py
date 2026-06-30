from datetime import datetime
from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.repositories.crm_sales import appointment_repo, site_survey_repo, proposal_repo, proposal_item_repo, order_repo
from app.repositories.crm import lead_repo, lead_note_repo, customer_repo
from app.models.crm_sales import Appointment, SiteSurvey, Proposal, ProposalItem, Order
from app.schemas.crm_sales import AppointmentCreate, AppointmentUpdate, SiteSurveyCreate, ProposalCreate, ProposalUpdate, OrderCreate

class AppointmentService:
    async def create_appointment(
        self, db: AsyncSession, obj_in: AppointmentCreate, user_id: str
    ) -> Appointment:
        appointment_data = obj_in.model_dump()
        # Strip timezone info to make it offset-naive for TIMESTAMP WITHOUT TIME ZONE column
        if appointment_data.get("scheduled_at") and appointment_data["scheduled_at"].tzinfo is not None:
            appointment_data["scheduled_at"] = appointment_data["scheduled_at"].replace(tzinfo=None)
            
        appointment_data["created_by_id"] = user_id
        appointment_data["status"] = "Scheduled"
        
        # Auto-assign a technician if not specified
        assigned_engineer_id = obj_in.assigned_engineer_id
        if not assigned_engineer_id:
            from app.models.auth import User, Role
            from sqlalchemy import select
            # Find roles
            res = await db.execute(select(Role).where(Role.name.in_(["Service Engineer", "Technician", "Installation Engineer"])))
            roles = res.scalars().all()
            role_ids = [r.id for r in roles]
            if role_ids:
                user_res = await db.execute(select(User).where(User.role_id.in_(role_ids), User.is_active == True).limit(1))
                auto_eng = user_res.scalar_one_or_none()
                if auto_eng:
                    assigned_engineer_id = auto_eng.id
            
            # Fallback: assign to Admin/Manager if no dedicated field engineers exist yet
            if not assigned_engineer_id:
                res_fb = await db.execute(select(Role).where(Role.name.in_(["Admin", "Manager"])))
                fb_roles = res_fb.scalars().all()
                fb_role_ids = [r.id for r in fb_roles]
                if fb_role_ids:
                    user_fb_res = await db.execute(select(User).where(User.role_id.in_(fb_role_ids), User.is_active == True).limit(1))
                    fb_eng = user_fb_res.scalar_one_or_none()
                    if fb_eng:
                        assigned_engineer_id = fb_eng.id
        
        appointment_data["assigned_engineer_id"] = assigned_engineer_id
        
        appointment = await appointment_repo.create(db, obj_in=appointment_data)
        appointment_id = appointment.id  # Capture ID before commit/expires
        
        # If purpose is Site Survey, automatically create a SiteSurvey record
        if obj_in.purpose == "Site Survey" and assigned_engineer_id:
            from app.repositories.crm_sales import site_survey_repo
            survey_data = {
                "lead_id": obj_in.lead_id,
                "customer_id": obj_in.customer_id,
                "conducted_by_id": assigned_engineer_id,
                "survey_date": appointment_data["scheduled_at"],
                "building_type": "Commercial", # default
                "floors_count": 1,
                "camera_count_indoor": 0,
                "camera_count_outdoor": 0,
                "cable_route_distance": 0,
                "complexity_level": "Low",
                "notes": f"Auto-generated from scheduled Site Survey: '{obj_in.title}'"
            }
            await site_survey_repo.create(db, obj_in=survey_data)
        
        # Log auto note on Lead if associated
        if obj_in.lead_id:
            # Convert UTC datetime to local timezone for the logged text note
            local_dt = obj_in.scheduled_at.astimezone()
            formatted_date = local_dt.strftime("%Y-%m-%d %I:%M %p")
            note_text = f"System: Scheduled a '{obj_in.purpose}' appointment for {formatted_date}."
            await lead_note_repo.create(db, obj_in={
                "lead_id": obj_in.lead_id,
                "user_id": user_id,
                "note": note_text
            })
            
        # Trigger notification to technician
        if assigned_engineer_id:
            from app.services.crm_notifications import notification_service
            from datetime import timedelta
            ist_time = appointment_data["scheduled_at"] + timedelta(hours=5, minutes=30)
            formatted_time = ist_time.strftime("%Y-%m-%d %I:%M %p")
            await notification_service.create_notification(
                db,
                user_id=assigned_engineer_id,
                title="New Task: Scheduled Appointment",
                message=f"You have been assigned to: '{obj_in.title}' scheduled for {formatted_time} (IST) (Purpose: {obj_in.purpose}).",
                type_str="Appointment"
            )

        # Re-fetch to load all selectin relationships before serialization
        return await appointment_repo.get(db, id=appointment_id)

    async def update_appointment(
        self, db: AsyncSession, appointment_id: int, obj_in: AppointmentUpdate, user_id: str
    ) -> Appointment:
        appointment = await appointment_repo.get(db, appointment_id)
        if not appointment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Appointment not found",
            )
            
        old_status = appointment.status
        old_assigned = appointment.assigned_engineer_id
        
        # Capture naive local variables before commit expires them
        app_title = appointment.title
        app_scheduled_at = appointment.scheduled_at
        app_lead_id = appointment.lead_id
        app_purpose = appointment.purpose
        
        update_data = obj_in.model_dump(exclude_unset=True)
        # Strip timezone info if updated
        if update_data.get("scheduled_at") and update_data["scheduled_at"].tzinfo is not None:
            update_data["scheduled_at"] = update_data["scheduled_at"].replace(tzinfo=None)
            
        updated = await appointment_repo.update(db, db_obj=appointment, obj_in=update_data)
        
        # Log status transition on Lead notes
        if "status" in update_data and update_data["status"] != old_status and app_lead_id:
            note_text = f"System: Appointment '{app_title}' marked as {update_data['status']}."
            await lead_note_repo.create(db, obj_in={
                "lead_id": app_lead_id,
                "user_id": user_id,
                "note": note_text
            })

        from datetime import timedelta
        # Format date in IST (+5:30 offset) for local display
        ist_time = (update_data.get("scheduled_at") or app_scheduled_at) + timedelta(hours=5, minutes=30)
        formatted_ist = ist_time.strftime("%Y-%m-%d %I:%M %p")

        # Trigger notification for rescheduling
        if "scheduled_at" in update_data:
            from app.services.crm_notifications import notification_service
            await notification_service.create_notification(
                db,
                user_id=user_id,
                title="Appointment Rescheduled",
                message=f"Appointment '{app_title}' rescheduled to {formatted_ist} (IST).",
                type_str="Appointment"
            )

        # Trigger notification for reassignment
        if "assigned_engineer_id" in update_data and update_data["assigned_engineer_id"] != old_assigned:
            new_eng_id = update_data["assigned_engineer_id"]
            from app.services.crm_notifications import notification_service
            
            # 1. Notify old technician about removal / transfer
            if old_assigned:
                await notification_service.create_notification(
                    db,
                    user_id=old_assigned,
                    title="Meeting Transferred",
                    message=f"Appointment '{app_title}' scheduled for {formatted_ist} (IST) has been transferred to another technician.",
                    type_str="Appointment"
                )
            
            # 2. Notify new technician about assignment
            if new_eng_id:
                await notification_service.create_notification(
                    db,
                    user_id=new_eng_id,
                    title="New Task Assignment",
                    message=f"You have been assigned to: '{app_title}' scheduled for {formatted_ist} (IST) (Purpose: {app_purpose}).",
                    type_str="Appointment"
                )
                
                # Update conducted_by_id on any associated SiteSurvey
                if app_purpose == "Site Survey" and app_lead_id:
                    from sqlalchemy import select
                    from app.models.crm_sales import SiteSurvey
                    from app.repositories.crm_sales import site_survey_repo
                    survey_res = await db.execute(select(SiteSurvey).where(SiteSurvey.lead_id == app_lead_id))
                    surveys = survey_res.scalars().all()
                    for s in surveys:
                        await site_survey_repo.update(db, db_obj=s, obj_in={"conducted_by_id": new_eng_id})
            
        # Re-fetch to load all selectin relationships before serialization
        return await appointment_repo.get(db, id=appointment_id)

class SiteSurveyService:
    async def create_survey(
        self, db: AsyncSession, obj_in: SiteSurveyCreate, user_id: str
    ) -> SiteSurvey:
        survey_data = obj_in.model_dump()
        survey_data["conducted_by_id"] = user_id
        survey = await site_survey_repo.create(db, obj_in=survey_data)
        survey_id = survey.id  # Capture ID before commit/expires
        
        # Auto-update Lead status to "Site Survey" and log note
        if obj_in.lead_id:
            lead = await lead_repo.get(db, obj_in.lead_id)
            if lead:
                # Update status
                await lead_repo.update(db, db_obj=lead, obj_in={"status": "Site Survey"})
                
                # Append audit note
                note_text = (
                    f"System: Site survey completed. "
                    f"Camera Count: {obj_in.camera_count_indoor} Indoor / {obj_in.camera_count_outdoor} Outdoor. "
                    f"Building Type: {obj_in.building_type}. Power Backup: {obj_in.power_backup_details or 'None'}. "
                    f"Cable Run: {obj_in.cable_route_distance}m. Complexity: {obj_in.complexity_level}."
                )
                await lead_note_repo.create(db, obj_in={
                    "lead_id": obj_in.lead_id,
                    "user_id": user_id,
                    "note": note_text
                })
                
        # Re-fetch to load all selectin relationships before serialization
        return await site_survey_repo.get(db, id=survey_id)

class ProposalService:
    async def generate_proposal_number(self, db: AsyncSession) -> str:
        current_year = datetime.utcnow().year
        latest_num = await proposal_repo.get_latest_proposal_number(db)
        
        next_serial = 1
        if latest_num and latest_num.startswith(f"PROP-{current_year}-"):
            try:
                serial_part = latest_num.split("-")[-1]
                next_serial = int(serial_part) + 1
            except ValueError:
                pass
                
        return f"PROP-{current_year}-{next_serial:04d}"

    async def create_proposal(
        self, db: AsyncSession, obj_in: ProposalCreate, user_id: str
    ) -> Proposal:
        proposal_number = await self.generate_proposal_number(db)
        
        # Header totals calculation
        total_amt = 0.0
        tax_amt = 0.0
        for item in obj_in.items:
            # item total = qty * unit_price
            item_subtotal = item.quantity * item.unit_price
            # apply discount percentage
            discount = item_subtotal * (item.discount_rate / 100.0)
            item_discounted = item_subtotal - discount
            # calculate tax
            tax = item_discounted * (item.tax_rate / 100.0)
            
            total_amt += item_discounted
            tax_amt += tax
            
        grand_total = total_amt + tax_amt - obj_in.discount_amount
        
        proposal_data = {
            "lead_id": obj_in.lead_id,
            "customer_id": obj_in.customer_id,
            "created_by_id": user_id,
            "proposal_number": proposal_number,
            "version": 1,
            "status": "Draft",
            "total_amount": total_amt,
            "tax_amount": tax_amt,
            "discount_amount": obj_in.discount_amount,
            "grand_total": max(0.0, grand_total)
        }
        
        proposal = await proposal_repo.create(db, obj_in=proposal_data)
        proposal_id = proposal.id
        
        # Create line items
        for item in obj_in.items:
            item_subtotal = item.quantity * item.unit_price
            discount = item_subtotal * (item.discount_rate / 100.0)
            item_discounted = item_subtotal - discount
            item_total = item_discounted + (item_discounted * (item.tax_rate / 100.0))
            
            item_data = item.model_dump()
            item_data["proposal_id"] = proposal_id
            item_data["total"] = item_total
            await proposal_item_repo.create(db, obj_in=item_data)
            
        # Log note and shift status on Lead
        if obj_in.lead_id:
            lead = await lead_repo.get(db, obj_in.lead_id)
            if lead:
                await lead_repo.update(db, db_obj=lead, obj_in={"status": "Proposal Sent"})
                note_text = f"System: Generated Proposal {proposal_number} v1. Grand Total: INR {max(0.0, grand_total):,.2f}."
                await lead_note_repo.create(db, obj_in={
                    "lead_id": obj_in.lead_id,
                    "user_id": user_id,
                    "note": note_text
                })
                
        # Re-fetch fully loaded proposal details
        return await proposal_repo.get(db, id=proposal_id)

    async def create_revision(
        self, db: AsyncSession, proposal_id: int, obj_in: ProposalCreate, user_id: str
    ) -> Proposal:
        old_proposal = await proposal_repo.get(db, proposal_id)
        if not old_proposal:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Proposal not found",
            )
            
        # Mark old proposal as revised
        await proposal_repo.update(db, db_obj=old_proposal, obj_in={"status": "Revised"})
        
        # Header totals calculation
        total_amt = 0.0
        tax_amt = 0.0
        for item in obj_in.items:
            item_subtotal = item.quantity * item.unit_price
            discount = item_subtotal * (item.discount_rate / 100.0)
            item_discounted = item_subtotal - discount
            tax = item_discounted * (item.tax_rate / 100.0)
            
            total_amt += item_discounted
            tax_amt += tax
            
        grand_total = total_amt + tax_amt - obj_in.discount_amount
        
        proposal_data = {
            "lead_id": old_proposal.lead_id,
            "customer_id": old_proposal.customer_id,
            "created_by_id": user_id,
            "proposal_number": old_proposal.proposal_number,
            "version": old_proposal.version + 1,
            "status": "Draft",
            "total_amount": total_amt,
            "tax_amount": tax_amt,
            "discount_amount": obj_in.discount_amount,
            "grand_total": max(0.0, grand_total)
        }
        
        proposal = await proposal_repo.create(db, obj_in=proposal_data)
        proposal_id = proposal.id
        
        # Create line items
        for item in obj_in.items:
            item_subtotal = item.quantity * item.unit_price
            discount = item_subtotal * (item.discount_rate / 100.0)
            item_discounted = item_subtotal - discount
            item_total = item_discounted + (item_discounted * (item.tax_rate / 100.0))
            
            item_data = item.model_dump()
            item_data["proposal_id"] = proposal_id
            item_data["total"] = item_total
            await proposal_item_repo.create(db, obj_in=item_data)
            
        # Log note
        if old_proposal.lead_id:
            note_text = f"System: Generated Proposal revision {proposal_data['proposal_number']} v{proposal_data['version']}. Grand Total: INR {max(0.0, grand_total):,.2f}."
            await lead_note_repo.create(db, obj_in={
                "lead_id": old_proposal.lead_id,
                "user_id": user_id,
                "note": note_text
            })
            
        return await proposal_repo.get(db, id=proposal_id)

class OrderService:
    async def generate_order_number(self, db: AsyncSession) -> str:
        current_year = datetime.utcnow().year
        latest_num = await order_repo.get_latest_order_number(db)
        
        next_serial = 1
        if latest_num and latest_num.startswith(f"ORD-{current_year}-"):
            try:
                serial_part = latest_num.split("-")[-1]
                next_serial = int(serial_part) + 1
            except ValueError:
                pass
                
        return f"ORD-{current_year}-{next_serial:04d}"

    async def confirm_order(
        self, db: AsyncSession, obj_in: OrderCreate, user_id: str
    ) -> Order:
        order_number = await self.generate_order_number(db)
        
        # Fetch proposal to grab total amount
        total_amount = 0.0
        if obj_in.proposal_id:
            proposal = await proposal_repo.get(db, obj_in.proposal_id)
            if proposal:
                total_amount = proposal.grand_total

                # Load items into memory before commits expire the SQLAlchemy active session
                items_to_deduct = [
                    {"product_name": p_item.product_name, "quantity": p_item.quantity}
                    for p_item in proposal.items
                ]

                # Mark proposal as Accepted
                await proposal_repo.update(db, db_obj=proposal, obj_in={"status": "Accepted"})

                # Auto-deduct inventory stock levels
                from sqlalchemy import select, func
                from app.models.crm_sales import InventoryItem
                from app.services.crm_inventory import inventory_service
                
                for item_info in items_to_deduct:
                    p_name = item_info["product_name"].strip().lower()
                    res = await db.execute(
                        select(InventoryItem).where(func.lower(InventoryItem.name) == p_name)
                    )
                    inv_item = res.scalar_one_or_none()
                    if inv_item:
                        try:
                            await inventory_service.record_movement(
                                db,
                                item_id=inv_item.id,
                                quantity=-int(item_info["quantity"]),
                                movement_type="Project Allocation",
                                reference_id=order_number,
                                notes=f"Auto-allocated to Order {order_number}."
                            )
                        except Exception as e:
                            # Log stock issue warning but prevent blocking the sales flow
                            print(f"Inventory Warning: Auto-deduct failed for {inv_item.name}: {str(e)}")
                
        order_data = {
            "lead_id": obj_in.lead_id,
            "customer_id": obj_in.customer_id,
            "proposal_id": obj_in.proposal_id,
            "order_number": order_number,
            "status": "Confirmed",
            "total_amount": total_amount,
            "confirmed_at": datetime.utcnow()
        }
        
        order = await order_repo.create(db, obj_in=order_data)
        order_id = order.id  # Capture ID before commit/expires
        
        # Auto-create Project execution record for installation
        from app.services.crm_execution import project_service
        await project_service.create_project_from_order(db, order_id)
        
        # Log Lead Won status
        if obj_in.lead_id:
            lead = await lead_repo.get(db, obj_in.lead_id)
            if lead:
                await lead_repo.update(db, db_obj=lead, obj_in={"status": "Won"})
                note_text = f"System: Lead Won! Confirmed order {order_number} for total of INR {total_amount:,.2f}."
                await lead_note_repo.create(db, obj_in={
                    "lead_id": obj_in.lead_id,
                    "user_id": user_id,
                    "note": note_text
                })
                
        # Re-fetch to load all selectin relationships before serialization
        return await order_repo.get(db, id=order_id)

appointment_service = AppointmentService()
site_survey_service = SiteSurveyService()
proposal_service = ProposalService()
order_service = OrderService()
