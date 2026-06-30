from typing import Optional, List
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.repositories.base import BaseRepository
from app.models.crm import Customer, Contact, Lead, LeadNote, LeadSource

class CustomerRepository(BaseRepository[Customer]):
    def __init__(self) -> None:
        super().__init__(Customer)

    async def get_by_email(self, db: AsyncSession, email: str) -> Optional[Customer]:
        query = select(Customer).where(Customer.email == email)
        result = await db.execute(query)
        return result.scalar_one_or_none()

class ContactRepository(BaseRepository[Contact]):
    def __init__(self) -> None:
        super().__init__(Contact)

class LeadSourceRepository(BaseRepository[LeadSource]):
    def __init__(self) -> None:
        super().__init__(LeadSource)

    async def get_all_sources(self, db: AsyncSession) -> List[LeadSource]:
        query = select(LeadSource)
        result = await db.execute(query)
        return list(result.scalars().all())

class LeadRepository(BaseRepository[Lead]):
    def __init__(self) -> None:
        super().__init__(Lead)

    async def get_by_owner(self, db: AsyncSession, owner_id: str) -> List[Lead]:
        query = select(Lead).where(Lead.owner_id == owner_id)
        result = await db.execute(query)
        return list(result.scalars().all())

    async def get_by_status(self, db: AsyncSession, status: str) -> List[Lead]:
        query = select(Lead).where(Lead.status == status)
        result = await db.execute(query)
        return list(result.scalars().all())

class LeadNoteRepository(BaseRepository[LeadNote]):
    def __init__(self) -> None:
        super().__init__(LeadNote)

customer_repo = CustomerRepository()
contact_repo = ContactRepository()
lead_repo = LeadRepository()
lead_note_repo = LeadNoteRepository()
lead_source_repo = LeadSourceRepository()
