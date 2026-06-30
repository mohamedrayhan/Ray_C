from typing import List, Dict, Any
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.deps import get_current_user
from app.models.auth import User
from app.models.crm import Lead
from app.models.crm_sales import Order, Proposal, Complaint, InventoryItem, Notification
from app.schemas.crm_reports import DashboardAnalyticsOut, NotificationOut

router = APIRouter()

@router.get("/reports/dashboard/", response_model=DashboardAnalyticsOut)
async def get_dashboard_analytics(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve compiled analytics payloads for sales conversions, monthly revenue, support ticket distributions, and warehouse reorder alerts."""
    from sqlalchemy import func

    # 1. Counts (calculated directly in the database to avoid massive ORM object hydration)
    total_leads = (await db.execute(select(func.count(Lead.id)))).scalar_one()
    total_proposals = (await db.execute(select(func.count(Proposal.id)))).scalar_one()
    
    # Only fetch the necessary columns for revenue calculation to minimize bandwidth
    orders_res = await db.execute(select(Order.confirmed_at, Order.total_amount))
    orders_data = orders_res.all()
    won_orders = len(orders_data)

    # 2. Conversion rate
    conversion_rate = (won_orders / total_leads * 100.0) if total_leads > 0 else 0.0

    # 3. Monthly Revenue
    revenue_map = {}
    for confirmed_at, total_amount in orders_data:
        if confirmed_at:
            month_name = confirmed_at.strftime("%B %Y")
            revenue_map[month_name] = revenue_map.get(month_name, 0.0) + float(total_amount)
    
    # Sort monthly revenue logically
    monthly_revenue = [{"month": m, "total": t} for m, t in revenue_map.items()]

    # 4. Ticket Distribution (Aggregated on database side via GROUP BY)
    complaints_res = await db.execute(
        select(Complaint.status, func.count(Complaint.id)).group_by(Complaint.status)
    )
    ticket_distribution = {status: count for status, count in complaints_res.all()}

    # 5. Low stock counts
    low_stock_count = (await db.execute(
        select(func.count(InventoryItem.id)).where(InventoryItem.stock_level <= InventoryItem.reorder_threshold)
    )).scalar_one()

    return {
        "conversion_rate": round(conversion_rate, 2),
        "total_leads": total_leads,
        "won_orders": won_orders,
        "total_proposals": total_proposals,
        "monthly_revenue": monthly_revenue,
        "ticket_distribution": ticket_distribution,
        "low_stock_count": low_stock_count
    }

@router.get("/notifications/", response_model=List[NotificationOut])
async def get_my_notifications(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve recent notifications and alerts logged for the current user."""
    query = select(Notification).where(Notification.user_id == current_user.id).order_by(Notification.created_at.desc()).limit(55)
    result = await db.execute(query)
    return list(result.scalars().all())

@router.put("/notifications/{notification_id}/read/", response_model=NotificationOut)
async def mark_notification_as_read(
    notification_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Mark a specific notification as read."""
    query = select(Notification).where(Notification.id == notification_id, Notification.user_id == current_user.id)
    result = await db.execute(query)
    notification = result.scalar_one_or_none()
    if not notification:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found"
        )
    notification.is_read = True
    db.add(notification)
    await db.commit()
    await db.refresh(notification)
    return notification

@router.put("/notifications/read-all/")
async def mark_all_notifications_as_read(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Mark all unread notifications for the logged-in user as read."""
    query = update(Notification).where(Notification.user_id == current_user.id, Notification.is_read == False).values(is_read=True)
    await db.execute(query)
    await db.commit()
    return {"status": "ok", "message": "All notifications marked as read"}
