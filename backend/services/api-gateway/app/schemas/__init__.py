"""
Schema package - re-exports from parent schemas.py and includes translation schemas.

Note: The schemas/ directory shadows the schemas.py file, so we need to
explicitly load schemas.py using importlib to re-export its classes.
"""

import importlib.util
from pathlib import Path

# Load the parent schemas.py module directly by file path
_schemas_path = Path(__file__).parent.parent / "schemas.py"
_spec = importlib.util.spec_from_file_location("_schemas_module", _schemas_path)
_schemas_module = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_schemas_module)

# Re-export all schema classes from schemas.py
TenantCreate = _schemas_module.TenantCreate
TenantResponse = _schemas_module.TenantResponse
TenantUpdate = _schemas_module.TenantUpdate
RoleCreate = _schemas_module.RoleCreate
RoleResponse = _schemas_module.RoleResponse
RoleUpdate = _schemas_module.RoleUpdate
UserCreate = _schemas_module.UserCreate
UserLogin = _schemas_module.UserLogin
UserResponse = _schemas_module.UserResponse
UserDetailResponse = _schemas_module.UserDetailResponse
UserUpdate = _schemas_module.UserUpdate
UserProfileResponse = _schemas_module.UserProfileResponse
DocumentCreate = _schemas_module.DocumentCreate
DocumentResponse = _schemas_module.DocumentResponse
DocumentDeleteResponse = _schemas_module.DocumentDeleteResponse
DocumentStatsResponse = _schemas_module.DocumentStatsResponse
TokenResponse = _schemas_module.TokenResponse
AuthSessionResponse = _schemas_module.AuthSessionResponse
LoginAttemptResponse = _schemas_module.LoginAttemptResponse
RefreshRequest = _schemas_module.RefreshRequest
AuditLogResponse = _schemas_module.AuditLogResponse
ErrorResponse = _schemas_module.ErrorResponse
PaginatedResponse = _schemas_module.PaginatedResponse
DashboardResponse = _schemas_module.DashboardResponse

# Import translation schemas from this package
from .translation import (
    TranslationRequest,
    BulkTranslationRequest,
    TranslationResponse,
    BulkTranslationResponse,
    LanguageInfo,
    LanguagesResponse,
    TranslationErrorResponse,
)

__all__ = [
    # From schemas.py
    "TenantCreate", "TenantResponse", "TenantUpdate",
    "RoleCreate", "RoleResponse", "RoleUpdate",
    "UserCreate", "UserLogin", "UserResponse", "UserDetailResponse",
    "UserUpdate", "UserProfileResponse",
    "DocumentCreate", "DocumentResponse", "DocumentDeleteResponse",
    "DocumentStatsResponse",
    "TokenResponse", "AuthSessionResponse", "LoginAttemptResponse",
    "RefreshRequest",
    "AuditLogResponse",
    "ErrorResponse", "PaginatedResponse", "DashboardResponse",
    # Translation schemas
    "TranslationRequest",
    "BulkTranslationRequest",
    "TranslationResponse",
    "BulkTranslationResponse",
    "LanguageInfo",
    "LanguagesResponse",
    "TranslationErrorResponse",
]
