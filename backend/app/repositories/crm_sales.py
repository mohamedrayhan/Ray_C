from typing import List, Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.repositories.base import BaseRepository
from app.models.crm_sales import Appointment, SiteSurvey, Proposal, ProposalItem, Order

class AppointmentRepository(BaseRepository[Appointment]):
    def __init__(self):
        super().__init__(Appointment)

    async def get_all_appointments(self, db: AsyncSession) -> List[Appointment]:
        query = select(self.model).order_by(self.model.scheduled_at.asc())
        result = await db.execute(query)
        return list(result.scalars().all())

    async def get_appointments_by_lead(self, db: AsyncSession, lead_id: int) -> List[Appointment]:
        query = select(self.model).where(self.model.lead_id == lead_id).order_by(self.model.scheduled_at.asc())
        result = await db.execute(query)
        return list(result.scalars().all())

class SiteSurveyRepository(BaseRepository[SiteSurvey]):
    def __init__(self):
        super().__init__(SiteSurvey)

    async def get_all_surveys(self, db: AsyncSession) -> List[SiteSurvey]:
        query = select(self.model).order_by(self.model.survey_date.desc())
        result = await db.execute(query)
        return list(result.scalars().all())

class ProposalRepository(BaseRepository[Proposal]):
    def __init__(self):
        super().__init__(Proposal)

    async def get_all_proposals(self, db: AsyncSession) -> List[Proposal]:
        query = select(self.model).order_by(self.model.created_at.desc())
        result = await db.execute(query)
        return list(result.scalars().all())

    async def get_latest_proposal_number(self, db: AsyncSession) -> Optional[str]:
        # Fetch the most recently created proposal to extract the serial number
        query = select(self.model.proposal_number).order_by(self.model.id.desc()).limit(1)
        result = await db.execute(query)
        return result.scalar_one_or_none()

class ProposalItemRepository(BaseRepository[ProposalItem]):
    def __init__(self):
        super().__init__(ProposalItem)

class OrderRepository(BaseRepository[Order]):
    def __init__(self):
        super().__init__(Order)

    async def get_all_orders(self, db: AsyncSession) -> List[Order]:
        query = select(self.model).order_by(self.model.confirmed_at.desc())
        result = await db.execute(query)
        return list(result.scalars().all())

    async def get_latest_order_number(self, db: AsyncSession) -> Optional[str]:
        query = select(self.model.order_number).order_by(self.model.id.desc()).limit(1)
        result = await db.execute(query)
        return result.scalar_one_or_none()

# Instantiations
appointment_repo = AppointmentRepository()
site_survey_repo = SiteSurveyRepository()
proposal_repo = ProposalRepository()
proposal_item_repo = ProposalItemRepository()
order_repo = OrderRepository()
