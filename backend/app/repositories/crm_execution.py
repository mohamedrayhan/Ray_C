from typing import List, Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.repositories.base import BaseRepository
from app.models.crm_sales import Project, ProjectChecklist, HandoverSignoff

class ProjectRepository(BaseRepository[Project]):
    def __init__(self):
        super().__init__(Project)

    async def get_all_projects(self, db: AsyncSession) -> List[Project]:
        query = select(self.model).order_by(self.model.created_at.desc())
        result = await db.execute(query)
        return list(result.scalars().all())

    async def get_projects_by_engineer(self, db: AsyncSession, engineer_id: str) -> List[Project]:
        query = select(self.model).where(self.model.assigned_engineer_id == engineer_id).order_by(self.model.scheduled_date.asc())
        result = await db.execute(query)
        return list(result.scalars().all())

class ProjectChecklistRepository(BaseRepository[ProjectChecklist]):
    def __init__(self):
        super().__init__(ProjectChecklist)

class HandoverSignoffRepository(BaseRepository[HandoverSignoff]):
    def __init__(self):
        super().__init__(HandoverSignoff)

project_repo = ProjectRepository()
project_checklist_repo = ProjectChecklistRepository()
handover_signoff_repo = HandoverSignoffRepository()
