from pydantic import BaseModel, EmailStr
from typing import List, Optional
from datetime import datetime

# Permission schemas
class PermissionBase(BaseModel):
    name: str
    description: Optional[str] = None

class PermissionOut(PermissionBase):
    id: int

    class Config:
        from_attributes = True

# Role schemas
class RoleBase(BaseModel):
    name: str
    description: Optional[str] = None

class RoleCreate(RoleBase):
    pass

class RoleOut(RoleBase):
    id: int
    permissions: List[PermissionOut] = []

    class Config:
        from_attributes = True

# User schemas
class UserBase(BaseModel):
    email: EmailStr
    name: str
    is_active: bool = True
    profile_picture: Optional[str] = None

class UserCreate(UserBase):
    password: str
    role_id: int

class UserOut(UserBase):
    id: str
    role: RoleOut
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

# Authentication schemas
class LoginRequest(BaseModel):
    email: str
    password: str

class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserOut

class TokenPayload(BaseModel):
    sub: str  # User ID
    exp: Optional[int] = None
    role: Optional[str] = None
    permissions: List[str] = []

class RefreshRequest(BaseModel):
    refresh_token: str
