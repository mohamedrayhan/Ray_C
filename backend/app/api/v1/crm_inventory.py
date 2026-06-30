from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.deps import get_current_user, PermissionChecker
from app.models.auth import User
from app.schemas.crm_inventory import (
    InventoryItemOut, InventoryItemCreate, 
    StockMovementOut, StockAdjustmentCreate,
    PurchaseRequisitionOut, PurchaseRequisitionCreate
)
from app.services.crm_inventory import inventory_service
from app.repositories.crm_inventory import inventory_item_repo, stock_movement_repo, purchase_requisition_repo

router = APIRouter()

@router.get("/inventory/", response_model=List[InventoryItemOut])
async def get_inventory(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve list of all registered inventory stock items."""
    return await inventory_item_repo.get_all_items(db)

@router.post("/inventory/", response_model=InventoryItemOut, status_code=status.HTTP_201_CREATED)
async def create_inventory_item(
    obj_in: InventoryItemCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["user:write"]))  # Admin/Manager only
):
    """Add a new stock item to the inventory catalog."""
    return await inventory_service.create_item(db, obj_in)

@router.post("/inventory/adjust/", response_model=StockMovementOut)
async def adjust_stock_level(
    obj_in: StockAdjustmentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Manually adjust stock counts (add or reduce item levels)."""
    return await inventory_service.adjust_stock(db, obj_in)

@router.get("/inventory/movements/", response_model=List[StockMovementOut])
async def get_stock_movements(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve audit history log ledger of all stock movement transactions."""
    return await stock_movement_repo.get_all_movements(db)

@router.get("/inventory/requisitions/", response_model=List[PurchaseRequisitionOut])
async def get_purchase_requisitions(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve list of all purchase requisition buy orders."""
    return await purchase_requisition_repo.get_all_requisitions(db)

@router.post("/inventory/requisitions/", response_model=PurchaseRequisitionOut, status_code=status.HTTP_201_CREATED)
async def create_purchase_requisition(
    obj_in: PurchaseRequisitionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """File a draft/requested purchase requisition for restocking low inventory items."""
    return await inventory_service.create_requisition(db, obj_in, current_user.id)

@router.put("/inventory/requisitions/{requisition_id}/approve/", response_model=PurchaseRequisitionOut)
async def approve_purchase_requisition(
    requisition_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["user:write"]))  # Admin/Manager only
):
    """Approve a filed purchase requisition."""
    return await inventory_service.approve_requisition(db, requisition_id)

@router.put("/inventory/requisitions/{requisition_id}/complete/", response_model=PurchaseRequisitionOut)
async def complete_purchase_requisition(
    requisition_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(PermissionChecker(["user:write"]))  # Admin/Manager only
):
    """Complete purchase order receipt, automatically executing a stock-in movement increment."""
    return await inventory_service.complete_requisition(db, requisition_id)
