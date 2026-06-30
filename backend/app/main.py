from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api.v1 import auth, users, customers, leads, crm_sales, crm_execution, crm_service, crm_inventory, crm_reports

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)

# Set CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(
    auth.router,
    prefix=f"{settings.API_V1_STR}/auth",
    tags=["Authentication"]
)
app.include_router(
    users.router,
    prefix=f"{settings.API_V1_STR}/users",
    tags=["User Management"]
)
app.include_router(
    customers.router,
    prefix=f"{settings.API_V1_STR}/customers",
    tags=["Customer Management"]
)
app.include_router(
    leads.router,
    prefix=f"{settings.API_V1_STR}/leads",
    tags=["Lead Management"]
)
app.include_router(
    crm_sales.router,
    prefix=settings.API_V1_STR,
    tags=["Sales Workflow"]
)
app.include_router(
    crm_execution.router,
    prefix=settings.API_V1_STR,
    tags=["Project Execution"]
)
app.include_router(
    crm_service.router,
    prefix=settings.API_V1_STR,
    tags=["After-Sales Service"]
)
app.include_router(
    crm_inventory.router,
    prefix=settings.API_V1_STR,
    tags=["Inventory Management"]
)
app.include_router(
    crm_reports.router,
    prefix=settings.API_V1_STR,
    tags=["Reports & Notifications"]
)

from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import os

# Mount frontend build directory if it exists (for unified Docker deployment)
frontend_dist_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend_dist")
if os.path.exists(frontend_dist_path):
    app.mount("/assets", StaticFiles(directory=os.path.join(frontend_dist_path, "assets")), name="assets")
    
    @app.get("/{catchall:path}")
    async def serve_frontend(catchall: str):
        # Don't intercept API routes or documentation
        if catchall.startswith("api/v1") or catchall.startswith("docs") or catchall.startswith("openapi.json"):
            return {"detail": "Not Found"}
            
        file_path = os.path.join(frontend_dist_path, catchall)
        if os.path.exists(file_path) and os.path.isfile(file_path):
            return FileResponse(file_path)
            
        return FileResponse(os.path.join(frontend_dist_path, "index.html"))
else:
    @app.get("/")
    def read_root():
        return {"status": "ok", "message": "Welcome to Ray-C Enterprise CRM API"}
