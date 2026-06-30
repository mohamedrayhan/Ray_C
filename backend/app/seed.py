import asyncio
import uuid
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy import select
from app.core.config import settings
from app.core.security import get_password_hash
from app.models.auth import Role, Permission, User, role_permissions
from app.models.crm import LeadSource

# List of required roles
ROLES = [
    {"name": "Admin", "description": "System Administrator with full access"},
    {"name": "Manager", "description": "Branch/Department Manager"},
    {"name": "Sales Executive", "description": "Sales lead and customer manager"},
    {"name": "Service Engineer", "description": "Technical support and surveys"},
    {"name": "Installation Engineer", "description": "On-site installation and checklists"},
    {"name": "Accounts", "description": "Order billing and inventory tracking"},
    {"name": "Customer", "description": "End-client accessing complaints and projects"},
    {"name": "Dealer", "description": "Partner reseller portal user"},
    {"name": "Technician", "description": "Junior technical support staff"},
    {"name": "Support Executive", "description": "Front-desk complaint logger"},
]

# List of permissions
PERMISSIONS = [
    {"name": "*", "description": "Superuser wildcard permission"},
    {"name": "user:write", "description": "Create or update user accounts"},
    {"name": "user:read", "description": "View user account details"},
    {"name": "user:delete", "description": "Remove user accounts"},
    {"name": "customer:write", "description": "Create or update customer profiles"},
    {"name": "customer:read", "description": "View customer profiles"},
    {"name": "lead:write", "description": "Create or update leads"},
    {"name": "lead:read", "description": "View lead logs"},
    {"name": "project:write", "description": "Create and manage projects"},
    {"name": "project:read", "description": "View project details"},
    {"name": "proposal:write", "description": "Create proposals"},
    {"name": "proposal:read", "description": "View proposals"},
    {"name": "complaint:write", "description": "Create complaints and tickets"},
    {"name": "complaint:read", "description": "View complaints and tickets"},
    {"name": "inventory:write", "description": "Manage warehouse inventory levels"},
    {"name": "inventory:read", "description": "View inventory levels"},
]

async def seed_database():
    engine = create_async_engine(settings.DATABASE_URL, connect_args={"statement_cache_size": 0})
    async_session = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    
    async with async_session() as session:
        print("Seeding permissions...")
        perm_map = {}
        for perm_data in PERMISSIONS:
            q = select(Permission).where(Permission.name == perm_data["name"])
            res = await session.execute(q)
            existing = res.scalar_one_or_none()
            if not existing:
                perm = Permission(**perm_data)
                session.add(perm)
                await session.flush()
                perm_map[perm.name] = perm
            else:
                perm_map[existing.name] = existing

        print("Seeding roles...")
        role_map = {}
        for role_data in ROLES:
            q = select(Role).where(Role.name == role_data["name"])
            res = await session.execute(q)
            existing = res.scalar_one_or_none()
            if not existing:
                role = Role(**role_data)
                session.add(role)
                await session.flush()
                role_map[role.name] = role
            else:
                role_map[existing.name] = existing

        print("Seeding lead sources...")
        lead_sources = ["Website", "Facebook", "Google Ads", "Referral", "Exhibition", "Cold Calling", "Walk-in", "Others"]
        for source_name in lead_sources:
            q = select(LeadSource).where(LeadSource.name == source_name)
            res = await session.execute(q)
            if not res.scalar_one_or_none():
                session.add(LeadSource(name=source_name))
        await session.flush()

        print("Linking permissions to roles...")
        role_perms_to_link = []
        
        # Link Admin to '*'
        admin_role = role_map.get("Admin")
        wildcard_perm = perm_map.get("*")
        if admin_role and wildcard_perm:
            role_perms_to_link.append((admin_role.id, wildcard_perm.id))
            
        # Link Sales Executive
        sales_role = role_map.get("Sales Executive")
        if sales_role:
            for p_name in ["customer:read", "customer:write", "lead:read", "lead:write", "proposal:read", "proposal:write", "project:read"]:
                p = perm_map.get(p_name)
                if p:
                    role_perms_to_link.append((sales_role.id, p.id))
                    
        # Link Service Engineer
        engineer_role = role_map.get("Service Engineer")
        if engineer_role:
            for p_name in ["customer:read", "lead:read", "project:read", "complaint:read", "complaint:write", "inventory:read"]:
                p = perm_map.get(p_name)
                if p:
                    role_perms_to_link.append((engineer_role.id, p.id))

        # Link Technician
        tech_role = role_map.get("Technician")
        if tech_role:
            for p_name in ["customer:read", "lead:read", "project:read", "complaint:read", "complaint:write", "inventory:read"]:
                p = perm_map.get(p_name)
                if p:
                    role_perms_to_link.append((tech_role.id, p.id))

        # Insert links
        for r_id, p_id in role_perms_to_link:
            q = select(role_permissions).where(
                role_permissions.c.role_id == r_id,
                role_permissions.c.permission_id == p_id
            )
            res = await session.execute(q)
            if not res.first():
                await session.execute(
                    role_permissions.insert().values(role_id=r_id, permission_id=p_id)
                )

        await session.commit()

        # Seed default admin user
        print("Checking default admin user...")
        admin_email = "admin@rayc.com"
        q = select(User).where(User.email == admin_email)
        res = await session.execute(q)
        existing_user = res.scalar_one_or_none()
        
        if not existing_user:
            admin_user = User(
                id=str(uuid.uuid4()),
                email=admin_email,
                name="System Admin",
                hashed_password=get_password_hash("admin123"),
                role_id=admin_role.id,
                is_active=True
            )
            session.add(admin_user)
            await session.commit()
            print(f"Default admin user created successfully! Email: {admin_email}, Password: admin123")
        else:
            print(f"Admin user already exists ({admin_email})")

        # Seed initial inventory items
        print("Checking default inventory items...")
        from app.models.crm_sales import InventoryItem
        DEFAULT_ITEMS = [
            {"sku": "CAM-IP-5MP", "name": "5MP IP Dome Camera", "category": "Camera", "stock_level": 50, "reorder_threshold": 10, "unit_price": 3500.00, "cost_price": 2600.00},
            {"sku": "NVR-8CH", "name": "8-Channel NVR", "category": "NVR", "stock_level": 12, "reorder_threshold": 3, "unit_price": 8500.00, "cost_price": 6200.00},
            {"sku": "HDD-2TB", "name": "2TB Surveillance HDD", "category": "Storage", "stock_level": 15, "reorder_threshold": 4, "unit_price": 5200.00, "cost_price": 3800.00},
            {"sku": "CAB-CAT6", "name": "Cat6 Cable Reel (305m)", "category": "Cable", "stock_level": 8, "reorder_threshold": 2, "unit_price": 6800.00, "cost_price": 5000.00}
        ]

        for item_data in DEFAULT_ITEMS:
            q = select(InventoryItem).where(InventoryItem.sku == item_data["sku"])
            res = await session.execute(q)
            existing = res.scalar_one_or_none()
            if not existing:
                session.add(InventoryItem(**item_data))
            else:
                existing.cost_price = item_data["cost_price"]
                existing.unit_price = item_data["unit_price"]
        await session.commit()

    await engine.dispose()
    print("Database seeding completed.")

if __name__ == "__main__":
    asyncio.run(seed_database())
