import uuid
from datetime import datetime
from typing import List, Optional
from sqlalchemy import String, Integer, DateTime, ForeignKey, Text, Numeric, JSON, Float
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.auth import User
from app.models.crm import Customer, Lead

class Appointment(Base):
    __tablename__ = "appointments"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    lead_id: Mapped[Optional[int]] = mapped_column(ForeignKey("leads.id", ondelete="SET NULL"), nullable=True)
    customer_id: Mapped[Optional[str]] = mapped_column(ForeignKey("customers.id", ondelete="SET NULL"), nullable=True)
    created_by_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    assigned_engineer_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    scheduled_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    purpose: Mapped[str] = mapped_column(String(50), nullable=False)  # Intro Call, Site Survey, Proposal Review, Negotiation, Other
    status: Mapped[str] = mapped_column(String(30), default="Scheduled")  # Scheduled, Completed, Rescheduled, Cancelled
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    lead: Mapped[Optional[Lead]] = relationship(lazy="selectin")
    customer: Mapped[Optional[Customer]] = relationship(lazy="selectin")
    created_by: Mapped[User] = relationship(lazy="selectin", foreign_keys=[created_by_id])
    assigned_engineer: Mapped[Optional[User]] = relationship(lazy="selectin", foreign_keys=[assigned_engineer_id])

class SiteSurvey(Base):
    __tablename__ = "site_surveys"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    lead_id: Mapped[Optional[int]] = mapped_column(ForeignKey("leads.id", ondelete="SET NULL"), nullable=True)
    customer_id: Mapped[Optional[str]] = mapped_column(ForeignKey("customers.id", ondelete="SET NULL"), nullable=True)
    conducted_by_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    
    survey_date: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    building_type: Mapped[str] = mapped_column(String(50), nullable=False)  # Residential, Commercial, Warehouse, Factory, Other
    floors_count: Mapped[int] = mapped_column(Integer, default=1)
    camera_count_indoor: Mapped[int] = mapped_column(Integer, default=0)
    camera_count_outdoor: Mapped[int] = mapped_column(Integer, default=0)
    nvr_location: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    power_backup_details: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    cable_route_distance: Mapped[int] = mapped_column(Integer, default=0)  # in meters
    complexity_level: Mapped[str] = mapped_column(String(20), default="Low")  # Low, Medium, High
    attachments: Mapped[Optional[list]] = mapped_column(JSON, default=[])  # URLs list of floor plans/photos
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    lead: Mapped[Optional[Lead]] = relationship(lazy="selectin")
    customer: Mapped[Optional[Customer]] = relationship(lazy="selectin")
    conducted_by: Mapped[User] = relationship(lazy="selectin")

class Proposal(Base):
    __tablename__ = "proposals"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    lead_id: Mapped[Optional[int]] = mapped_column(ForeignKey("leads.id", ondelete="SET NULL"), nullable=True)
    customer_id: Mapped[Optional[str]] = mapped_column(ForeignKey("customers.id", ondelete="SET NULL"), nullable=True)
    created_by_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    
    proposal_number: Mapped[str] = mapped_column(String(50), nullable=False)  # PROP-YYYY-XXXX
    version: Mapped[int] = mapped_column(Integer, default=1)
    status: Mapped[str] = mapped_column(String(30), default="Draft")  # Draft, Sent, Revised, Accepted, Rejected
    
    total_amount: Mapped[float] = mapped_column(Numeric(12, 2), default=0.0)
    tax_amount: Mapped[float] = mapped_column(Numeric(12, 2), default=0.0)
    discount_amount: Mapped[float] = mapped_column(Numeric(12, 2), default=0.0)
    grand_total: Mapped[float] = mapped_column(Numeric(12, 2), default=0.0)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    lead: Mapped[Optional[Lead]] = relationship(lazy="selectin")
    customer: Mapped[Optional[Customer]] = relationship(lazy="selectin")
    created_by: Mapped[User] = relationship(lazy="selectin")
    items: Mapped[List["ProposalItem"]] = relationship(back_populates="proposal", cascade="all, delete-orphan", lazy="selectin")

class ProposalItem(Base):
    __tablename__ = "proposal_items"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    proposal_id: Mapped[int] = mapped_column(ForeignKey("proposals.id", ondelete="CASCADE"), nullable=False)
    
    product_name: Mapped[str] = mapped_column(String(100), nullable=False)  # Model Code / Device
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    unit_price: Mapped[float] = mapped_column(Numeric(12, 2), default=0.0)  # Selling Price
    cost_price: Mapped[float] = mapped_column(Numeric(12, 2), default=0.0)  # Internal Margin check
    tax_rate: Mapped[float] = mapped_column(Numeric(5, 2), default=18.0)  # GST standard 18%
    discount_rate: Mapped[float] = mapped_column(Numeric(5, 2), default=0.0)
    total: Mapped[float] = mapped_column(Numeric(12, 2), default=0.0)

    # Relationships
    proposal: Mapped[Proposal] = relationship(back_populates="items")

class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    lead_id: Mapped[Optional[int]] = mapped_column(ForeignKey("leads.id", ondelete="SET NULL"), nullable=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id", ondelete="RESTRICT"), nullable=False)
    proposal_id: Mapped[Optional[int]] = mapped_column(ForeignKey("proposals.id", ondelete="SET NULL"), nullable=True)
    
    order_number: Mapped[str] = mapped_column(String(50), nullable=False)  # ORD-YYYY-XXXX
    status: Mapped[str] = mapped_column(String(30), default="Confirmed")  # Confirmed, Processing, Installed, Completed, Cancelled
    total_amount: Mapped[float] = mapped_column(Numeric(12, 2), default=0.0)
    
    confirmed_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    lead: Mapped[Optional[Lead]] = relationship(lazy="selectin")
    customer: Mapped[Customer] = relationship(lazy="selectin")
    proposal: Mapped[Optional[Proposal]] = relationship(lazy="selectin")

class Project(Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="RESTRICT"), unique=True, nullable=False)
    assigned_engineer_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    
    status: Mapped[str] = mapped_column(String(30), default="Scheduled")  # Scheduled, In Progress, Handed Over, Completed
    scheduled_date: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    order: Mapped[Order] = relationship(lazy="selectin")
    assigned_engineer: Mapped[Optional[User]] = relationship(lazy="selectin")
    checklists: Mapped[List["ProjectChecklist"]] = relationship(back_populates="project", cascade="all, delete-orphan", lazy="selectin")
    signoff: Mapped[Optional["HandoverSignoff"]] = relationship(back_populates="project", cascade="all, delete-orphan", lazy="selectin")

class ProjectChecklist(Base):
    __tablename__ = "project_checklists"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    
    task_name: Mapped[str] = mapped_column(String(100), nullable=False)
    is_completed: Mapped[bool] = mapped_column(default=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    completed_by_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    project: Mapped[Project] = relationship(back_populates="checklists")
    completed_by: Mapped[Optional[User]] = relationship(lazy="selectin")

class HandoverSignoff(Base):
    __tablename__ = "handover_signoffs"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), unique=True, nullable=False)
    
    customer_representative_name: Mapped[str] = mapped_column(String(100), nullable=False)
    signoff_date: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    remarks: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    customer_signature_data: Mapped[str] = mapped_column(Text, nullable=False)  # Base64 Canvas Drawing
    satisfaction_rating: Mapped[int] = mapped_column(Integer, default=5)

    # Relationships
    project: Mapped[Project] = relationship(back_populates="signoff")

class Warranty(Base):
    __tablename__ = "warranties"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), unique=True, nullable=False)
    
    start_date: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    end_date: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="Active")  # Active, Expired, Void
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Relationships
    order: Mapped[Order] = relationship(lazy="selectin")

class Complaint(Base):
    __tablename__ = "complaints"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id", ondelete="CASCADE"), nullable=False)
    project_id: Mapped[Optional[int]] = mapped_column(ForeignKey("projects.id", ondelete="SET NULL"), nullable=True)
    assigned_engineer_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    title: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    priority: Mapped[str] = mapped_column(String(20), default="Medium")  # Low, Medium, High, Critical
    status: Mapped[str] = mapped_column(String(30), default="Open")  # Open, Assigned, Resolved, Closed
    resolution_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    hardware_replaced: Mapped[bool] = mapped_column(default=False)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    customer: Mapped[Customer] = relationship(lazy="selectin")
    project: Mapped[Optional[Project]] = relationship(lazy="selectin")
    assigned_engineer: Mapped[Optional[User]] = relationship(lazy="selectin")

class InventoryItem(Base):
    __tablename__ = "inventory_items"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    sku: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False)  # Camera, NVR, Storage, Cable, Accessories, Other
    stock_level: Mapped[int] = mapped_column(Integer, default=0)
    reorder_threshold: Mapped[int] = mapped_column(Integer, default=5)
    unit_price: Mapped[float] = mapped_column(Float, default=0.0)
    cost_price: Mapped[float] = mapped_column(Float, default=0.0)

class StockMovement(Base):
    __tablename__ = "stock_movements"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    item_id: Mapped[int] = mapped_column(ForeignKey("inventory_items.id", ondelete="CASCADE"), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)  # positive for stock-in, negative for stock-out
    movement_type: Mapped[str] = mapped_column(String(50), nullable=False)  # Stock In, Project Allocation, Ticket Repair, Write-off, Manual Adjustment
    reference_id: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)  # order number, ticket ID, etc.
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    # Relationships
    item: Mapped[InventoryItem] = relationship(lazy="selectin")

class PurchaseRequisition(Base):
    __tablename__ = "purchase_requisitions"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    item_id: Mapped[int] = mapped_column(ForeignKey("inventory_items.id", ondelete="CASCADE"), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="Draft")  # Draft, Requested, Approved, Completed, Cancelled
    requested_by_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    item: Mapped[InventoryItem] = relationship(lazy="selectin")
    requested_by: Mapped[Optional[User]] = relationship(lazy="selectin")

class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title: Mapped[str] = mapped_column(String(100), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    type: Mapped[str] = mapped_column(String(30), default="Info")  # Lead, Appointment, Complaint, Inventory, Info
    is_read: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    # Relationships
    user: Mapped[User] = relationship(lazy="selectin")
