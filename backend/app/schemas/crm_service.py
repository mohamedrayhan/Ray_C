from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel
from app.schemas.crm_sales import OrderOut, SalesUserOut
from app.schemas.crm import CustomerOut

class WarrantyOut(BaseModel):
    id: int
    order_id: int
    start_date: datetime
    end_date: datetime
    status: str
    notes: Optional[str] = None
    order: Optional[OrderOut] = None

    class Config:
        from_attributes = True

class ComplaintOut(BaseModel):
    id: int
    customer_id: str
    project_id: Optional[int] = None
    assigned_engineer_id: Optional[str] = None
    title: str
    description: str
    priority: str
    status: str
    resolution_notes: Optional[str] = None
    hardware_replaced: bool
    created_at: datetime
    updated_at: datetime

    customer: Optional[CustomerOut] = None
    assigned_engineer: Optional[SalesUserOut] = None

    class Config:
        from_attributes = True

class ComplaintCreate(BaseModel):
    customer_id: str
    project_id: Optional[int] = None
    title: str
    description: str
    priority: str = "Medium"

class ComplaintAssign(BaseModel):
    assigned_engineer_id: str

class ComplaintResolve(BaseModel):
    resolution_notes: str
    hardware_replaced: bool = False

class WarrantyCreate(BaseModel):
    order_id: int
    duration_months: int = 12
    notes: Optional[str] = None
