from sqlalchemy.ext.asyncio import AsyncSession
from app.models.crm_sales import Notification

class NotificationService:
    async def create_notification(
        self, db: AsyncSession, user_id: str, title: str, message: str, type_str: str = "Info"
    ) -> Notification:
        notification = Notification(
            user_id=user_id,
            title=title,
            message=message,
            type=type_str,
            is_read=False
        )
        db.add(notification)
        await db.commit()
        await db.refresh(notification)
        return notification

notification_service = NotificationService()
