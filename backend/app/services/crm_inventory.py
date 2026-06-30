from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.repositories.crm_inventory import inventory_item_repo, stock_movement_repo, purchase_requisition_repo
from app.models.crm_sales import InventoryItem, StockMovement, PurchaseRequisition
from app.schemas.crm_inventory import StockAdjustmentCreate, PurchaseRequisitionCreate, InventoryItemCreate

class InventoryService:
    async def create_item(
        self, db: AsyncSession, obj_in: InventoryItemCreate
    ) -> InventoryItem:
        existing = await inventory_item_repo.get_by_sku(db, sku=obj_in.sku)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"SKU {obj_in.sku} already exists in inventory."
            )
        
        item = await inventory_item_repo.create(db, obj_in=obj_in.model_dump())
        
        # Log initial stock if any
        if obj_in.stock_level > 0:
            await stock_movement_repo.create(db, obj_in={
                "item_id": item.id,
                "quantity": obj_in.stock_level,
                "movement_type": "Stock In",
                "notes": "Initial stock seeding upon registration"
            })
            
        return await inventory_item_repo.get(db, id=item.id)

    async def record_movement(
        self, db: AsyncSession, item_id: int, quantity: int, movement_type: str, 
        reference_id: Optional[str] = None, notes: Optional[str] = None
    ) -> StockMovement:
        item = await inventory_item_repo.get(db, id=item_id)
        if not item:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Inventory item not found"
            )

        new_stock = item.stock_level + quantity
        if new_stock < 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for {item.name}. Available: {item.stock_level}, requested reduction: {abs(quantity)}"
            )

        # Update stock level
        await inventory_item_repo.update(db, db_obj=item, obj_in={"stock_level": new_stock})

        # Save movement ledger record
        movement = await stock_movement_repo.create(db, obj_in={
            "item_id": item_id,
            "quantity": quantity,
            "movement_type": movement_type,
            "reference_id": reference_id,
            "notes": notes
        })

        return movement

    async def adjust_stock(
        self, db: AsyncSession, obj_in: StockAdjustmentCreate
    ) -> StockMovement:
        # Determine movement type based on sign of quantity
        m_type = obj_in.movement_type
        if m_type == "Manual Adjustment":
            m_type = "Stock In" if obj_in.quantity >= 0 else "Manual Stock-out"

        return await self.record_movement(
            db, 
            item_id=obj_in.item_id, 
            quantity=obj_in.quantity, 
            movement_type=m_type,
            reference_id=obj_in.reference_id,
            notes=obj_in.notes
        )

    async def create_requisition(
        self, db: AsyncSession, obj_in: PurchaseRequisitionCreate, user_id: str
    ) -> PurchaseRequisition:
        req = await purchase_requisition_repo.create(db, obj_in={
            "item_id": obj_in.item_id,
            "quantity": obj_in.quantity,
            "status": "Requested",
            "requested_by_id": user_id
        })
        return await purchase_requisition_repo.get(db, id=req.id)

    async def approve_requisition(
        self, db: AsyncSession, requisition_id: int
    ) -> PurchaseRequisition:
        req = await purchase_requisition_repo.get(db, id=requisition_id)
        if not req:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Requisition not found"
            )
        return await purchase_requisition_repo.update(db, db_obj=req, obj_in={"status": "Approved"})

    async def complete_requisition(
        self, db: AsyncSession, requisition_id: int
    ) -> PurchaseRequisition:
        req = await purchase_requisition_repo.get(db, id=requisition_id)
        if not req:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Requisition not found"
            )
        
        if req.status == "Completed":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Requisition already completed"
            )

        # Capture details before record_movement commits/expires the instance
        item_id = req.item_id
        quantity = req.quantity

        # Trigger stock increment
        await self.record_movement(
            db,
            item_id=item_id,
            quantity=quantity,
            movement_type="Stock In",
            reference_id=f"REQ-{requisition_id}",
            notes=f"Completed purchase requisition PO#{requisition_id}"
        )

        # Re-query requisition fresh to update its status
        fresh_req = await purchase_requisition_repo.get(db, id=requisition_id)
        return await purchase_requisition_repo.update(db, db_obj=fresh_req, obj_in={"status": "Completed"})

inventory_service = InventoryService()
