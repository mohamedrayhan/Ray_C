from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel
from app.schemas.auth import UserOut

class InventoryItemOut(BaseModel):
    id: int
    sku: str
    name: str
    category: str
    stock_level: int
    reorder_threshold: int
    unit_price: float
    cost_price: float

    class Config:
        from_attributes = True

class InventoryItemCreate(BaseModel):
    sku: str
    name: str
    category: str
    stock_level: int = 0
    reorder_threshold: int = 5
    unit_price: float = 0.0
    cost_price: float = 0.0

class StockMovementOut(BaseModel):
    id: int
    item_id: int
    quantity: int
    movement_type: str
    reference_id: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    item: Optional[InventoryItemOut] = None

    class Config:
        from_attributes = True

class StockAdjustmentCreate(BaseModel):
    item_id: int
    quantity: int  # Positive for adding stock, negative for reducing stock
    movement_type: str = "Manual Adjustment"
    reference_id: Optional[str] = None
    notes: Optional[str] = None

class PurchaseRequisitionOut(BaseModel):
    id: int
    item_id: int
    quantity: int
    status: str
    requested_by_id: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    item: Optional[InventoryItemOut] = None
    requested_by: Optional[UserOut] = None

    class Config:
        from_attributes = True

class PurchaseRequisitionCreate(BaseModel):
    item_id: int
    quantity: int
