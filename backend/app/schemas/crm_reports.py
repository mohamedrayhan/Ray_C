from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel

# Reports Schemas
class DashboardAnalyticsOut(BaseModel):
    conversion_rate: float
    total_leads: int
    won_orders: int
    total_proposals: int
    monthly_revenue: List[Dict[str, Any]] = []  # e.g., [{"month": "June", "total": 45000}]
    ticket_distribution: Dict[str, int] = {}    # e.g., {"Open": 4, "Assigned": 2, "Resolved": 10}
    low_stock_count: int

    class Config:
        from_attributes = True

# Notification Schemas
class NotificationOut(BaseModel):
    id: int
    user_id: str
    title: str
    message: str
    type: str
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True
