from pydantic import BaseModel, EmailStr
from typing import List, Optional
from datetime import datetime

# Contact schemas
class ContactBase(BaseModel):
    name: str
    designation: Optional[str] = None
    email: EmailStr
    mobile: str

class ContactCreate(ContactBase):
    pass

class ContactOut(ContactBase):
    id: int
    customer_id: str

    class Config:
        from_attributes = True

# Customer schemas
class CustomerBase(BaseModel):
    company_name: str
    gstin: Optional[str] = None
    address: str
    email: EmailStr
    mobile: str
    alternate_mobile: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    customer_type: str = "Retail"

class CustomerCreate(CustomerBase):
    contacts: List[ContactCreate] = []

class CustomerUpdate(BaseModel):
    company_name: Optional[str] = None
    gstin: Optional[str] = None
    address: Optional[str] = None
    email: Optional[EmailStr] = None
    mobile: Optional[str] = None
    alternate_mobile: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    customer_type: Optional[str] = None

class CustomerOut(CustomerBase):
    id: str
    contacts: List[ContactOut] = []
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

# Lead Source schemas
class LeadSourceOut(BaseModel):
    id: int
    name: str

    class Config:
        from_attributes = True

# Minimal User summary for Lead owner lookup
class LeadOwnerOut(BaseModel):
    id: str
    name: str
    email: str

    class Config:
        from_attributes = True

# Lead Note schemas
class LeadNoteBase(BaseModel):
    note: str

class LeadNoteCreate(LeadNoteBase):
    pass

class LeadNoteOut(LeadNoteBase):
    id: int
    lead_id: int
    user_id: str
    user: LeadOwnerOut
    created_at: datetime

    class Config:
        from_attributes = True

# Lead schemas
class LeadBase(BaseModel):
    title: str
    source_id: int
    priority: str = "Medium"
    expected_revenue: float = 0.0
    status: str = "New"
    description: Optional[str] = None

class LeadCreate(LeadBase):
    customer_id: Optional[str] = None
    # Support creating a new customer inline during lead creation
    new_customer: Optional[CustomerCreate] = None

class LeadUpdate(BaseModel):
    title: Optional[str] = None
    source_id: Optional[int] = None
    priority: Optional[str] = None
    expected_revenue: Optional[float] = None
    status: Optional[str] = None
    description: Optional[str] = None
    owner_id: Optional[str] = None



class LeadOut(LeadBase):
    id: int
    customer: Optional[CustomerOut] = None
    owner: LeadOwnerOut
    notes: List[LeadNoteOut] = []
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
