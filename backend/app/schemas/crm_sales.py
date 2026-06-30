from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field
from app.schemas.crm import CustomerOut, LeadOut
from app.schemas.auth import UserOut

# Minimal user schema for sales outputs
class SalesUserOut(BaseModel):
    id: str
    name: str
    email: str

    class Config:
        from_attributes = True

# Appointment schemas
class AppointmentBase(BaseModel):
    title: str = Field(..., max_length=150)
    scheduled_at: datetime
    purpose: str = Field(..., max_length=50)  # Intro Call, Site Survey, Proposal Review, Negotiation, Other
    notes: Optional[str] = None

class AppointmentCreate(AppointmentBase):
    lead_id: Optional[int] = None
    customer_id: Optional[str] = None
    assigned_engineer_id: Optional[str] = None

class AppointmentUpdate(BaseModel):
    status: Optional[str] = Field(None, max_length=30)  # Scheduled, Completed, Rescheduled, Cancelled
    notes: Optional[str] = None
    scheduled_at: Optional[datetime] = None
    purpose: Optional[str] = None
    assigned_engineer_id: Optional[str] = None

class AppointmentOut(AppointmentBase):
    id: int
    lead_id: Optional[int] = None
    customer_id: Optional[str] = None
    created_by_id: str
    assigned_engineer_id: Optional[str] = None
    status: str
    created_at: datetime
    updated_at: datetime
    
    # Nested relations
    lead: Optional[LeadOut] = None
    customer: Optional[CustomerOut] = None
    created_by: Optional[SalesUserOut] = None
    assigned_engineer: Optional[SalesUserOut] = None

    class Config:
        from_attributes = True

# Site Survey schemas
class SiteSurveyBase(BaseModel):
    building_type: str = Field(..., max_length=50)  # Residential, Commercial, Warehouse, Factory, Other
    floors_count: int = 1
    camera_count_indoor: int = 0
    camera_count_outdoor: int = 0
    nvr_location: Optional[str] = Field(None, max_length=100)
    power_backup_details: Optional[str] = Field(None, max_length=200)
    cable_route_distance: int = 0  # in meters
    complexity_level: str = Field("Low", max_length=20)  # Low, Medium, High
    attachments: Optional[List[str]] = []
    notes: Optional[str] = None

class SiteSurveyCreate(SiteSurveyBase):
    lead_id: Optional[int] = None
    customer_id: Optional[str] = None
    conducted_by_id: str  # Staff user ID who is doing it

class SiteSurveyUpdate(BaseModel):
    building_type: Optional[str] = None
    floors_count: Optional[int] = None
    camera_count_indoor: Optional[int] = None
    camera_count_outdoor: Optional[int] = None
    nvr_location: Optional[str] = None
    power_backup_details: Optional[str] = None
    cable_route_distance: Optional[int] = None
    complexity_level: Optional[str] = None
    notes: Optional[str] = None
    conducted_by_id: Optional[str] = None

class SiteSurveyOut(SiteSurveyBase):
    id: int
    lead_id: Optional[int] = None
    customer_id: Optional[str] = None
    conducted_by_id: str
    survey_date: datetime
    created_at: datetime
    updated_at: datetime

    lead: Optional[LeadOut] = None
    customer: Optional[CustomerOut] = None
    conducted_by: Optional[SalesUserOut] = None

    class Config:
        from_attributes = True

# Proposal Item schemas
class ProposalItemBase(BaseModel):
    product_name: str = Field(..., max_length=100)
    description: Optional[str] = None
    quantity: int = 1
    unit_price: float = 0.0
    cost_price: float = 0.0
    tax_rate: float = 18.0
    discount_rate: float = 0.0

class ProposalItemCreate(ProposalItemBase):
    pass

class ProposalItemOut(ProposalItemBase):
    id: int
    proposal_id: int
    total: float

    class Config:
        from_attributes = True

# Proposal schemas
class ProposalCreate(BaseModel):
    lead_id: Optional[int] = None
    customer_id: Optional[str] = None
    discount_amount: float = 0.0
    items: List[ProposalItemCreate]

class ProposalUpdate(BaseModel):
    status: Optional[str] = Field(None, max_length=30)  # Draft, Sent, Revised, Accepted, Rejected

class ProposalOut(BaseModel):
    id: int
    lead_id: Optional[int] = None
    customer_id: Optional[str] = None
    created_by_id: str
    proposal_number: str
    version: int
    status: str
    total_amount: float
    tax_amount: float
    discount_amount: float
    grand_total: float
    created_at: datetime
    updated_at: datetime

    lead: Optional[LeadOut] = None
    customer: Optional[CustomerOut] = None
    created_by: Optional[SalesUserOut] = None
    items: List[ProposalItemOut] = []

    class Config:
        from_attributes = True

# Order schemas
class OrderCreate(BaseModel):
    lead_id: Optional[int] = None
    customer_id: str
    proposal_id: Optional[int] = None

class OrderUpdate(BaseModel):
    status: Optional[str] = Field(None, max_length=30)  # Confirmed, Processing, Installed, Completed, Cancelled

class OrderOut(BaseModel):
    id: int
    lead_id: Optional[int] = None
    customer_id: str
    proposal_id: Optional[int] = None
    order_number: str
    status: str
    total_amount: float
    confirmed_at: datetime
    created_at: datetime
    updated_at: datetime

    lead: Optional[LeadOut] = None
    customer: Optional[CustomerOut] = None
    proposal: Optional[ProposalOut] = None

    class Config:
        from_attributes = True
