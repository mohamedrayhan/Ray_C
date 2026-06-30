from typing import List
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.repositories.base import BaseRepository
from app.models.crm_sales import InventoryItem, StockMovement, PurchaseRequisition

class InventoryItemRepository(BaseRepository[InventoryItem]):
    def __init__(self):
        super().__init__(InventoryItem)

    async def get_all_items(self, db: AsyncSession) -> List[InventoryItem]:
        query = select(self.model).order_by(self.model.sku.asc())
        result = await db.execute(query)
        return list(result.scalars().all())

    async def get_by_sku(self, db: AsyncSession, sku: str) -> InventoryItem:
        query = select(self.model).where(self.model.sku == sku)
        result = await db.execute(query)
        return result.scalar_one_or_none()

class StockMovementRepository(BaseRepository[StockMovement]):
    def __init__(self):
        super().__init__(StockMovement)

    async def get_all_movements(self, db: AsyncSession) -> List[StockMovement]:
        query = select(self.model).order_by(self.model.created_at.desc())
        result = await db.execute(query)
        return list(result.scalars().all())

class PurchaseRequisitionRepository(BaseRepository[PurchaseRequisition]):
    def __init__(self):
        super().__init__(PurchaseRequisition)

    async def get_all_requisitions(self, db: AsyncSession) -> List[PurchaseRequisition]:
        query = select(self.model).order_by(self.model.created_at.desc())
        result = await db.execute(query)
        return list(result.scalars().all())

inventory_item_repo = InventoryItemRepository()
stock_movement_repo = StockMovementRepository()
purchase_requisition_repo = PurchaseRequisitionRepository()
