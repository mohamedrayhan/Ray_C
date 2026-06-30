from typing import List
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.repositories.base import BaseRepository
from app.models.crm_sales import Warranty, Complaint

class WarrantyRepository(BaseRepository[Warranty]):
    def __init__(self):
        super().__init__(Warranty)

    async def get_all_warranties(self, db: AsyncSession) -> List[Warranty]:
        query = select(self.model).order_by(self.model.end_date.desc())
        result = await db.execute(query)
        return list(result.scalars().all())

class ComplaintRepository(BaseRepository[Complaint]):
    def __init__(self):
        super().__init__(Complaint)

    async def get_all_complaints(self, db: AsyncSession) -> List[Complaint]:
        query = select(self.model).order_by(self.model.created_at.desc())
        result = await db.execute(query)
        return list(result.scalars().all())

    async def get_complaints_by_engineer(self, db: AsyncSession, engineer_id: str) -> List[Complaint]:
        query = select(self.model).where(self.model.assigned_engineer_id == engineer_id).order_by(self.model.created_at.desc())
        result = await db.execute(query)
        return list(result.scalars().all())

warranty_repo = WarrantyRepository()
complaint_repo = ComplaintRepository()
