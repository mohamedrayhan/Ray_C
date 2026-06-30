from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel
from app.schemas.crm_sales import OrderOut, SalesUserOut

class ProjectChecklistOut(BaseModel):
    id: int
    project_id: int
    task_name: str
    is_completed: bool
    completed_at: Optional[datetime] = None
    completed_by_id: Optional[str] = None
    completed_by: Optional[SalesUserOut] = None

    class Config:
        from_attributes = True

class HandoverSignoffOut(BaseModel):
    id: int
    project_id: int
    customer_representative_name: str
    signoff_date: datetime
    remarks: Optional[str] = None
    customer_signature_data: str  # Base64 canvas string
    satisfaction_rating: int

    class Config:
        from_attributes = True

class ProjectOut(BaseModel):
    id: int
    order_id: int
    assigned_engineer_id: Optional[str] = None
    status: str
    scheduled_date: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    order: Optional[OrderOut] = None
    assigned_engineer: Optional[SalesUserOut] = None
    checklists: List[ProjectChecklistOut] = []
    signoff: Optional[HandoverSignoffOut] = None

    class Config:
        from_attributes = True

class ProjectSchedule(BaseModel):
    assigned_engineer_id: str
    scheduled_date: datetime

class HandoverSignoffCreate(BaseModel):
    customer_representative_name: str
    customer_signature_data: str  # Base64 Canvas Drawing
    remarks: Optional[str] = None
    satisfaction_rating: int = 5
    warranty_duration_months: int = 12

class ChecklistItemCreate(BaseModel):
    task_name: str
