"""
TOTP (Time-based One-Time Password) handler for 2FA.
Implements RFC 6238 using pyotp library.
"""

import pyotp
import qrcode
from io import BytesIO
import base64
import secrets
import hashlib
from typing import Tuple, List


def generate_totp_secret() -> str:
    """
    Generate a random base32 TOTP secret.
    
    Returns:
        str: Base32-encoded secret for TOTP generation
    """
    return pyotp.random_base32()


def get_totp_uri(secret: str, email: str, issuer: str = "TenderAI") -> str:
    """
    Generate otpauth:// URI for QR code.
    
    Args:
        secret: Base32-encoded TOTP secret
        email: User's email address
        issuer: Issuer name (appears in authenticator app)
        
    Returns:
        str: otpauth:// URI
    """
    totp = pyotp.TOTP(secret)
    return totp.provisioning_uri(name=email, issuer_name=issuer)


def generate_qr_code(uri: str) -> str:
    """
    Generate QR code from otpauth URI.
    
    Args:
        uri: otpauth:// URI
        
    Returns:
        str: Base64-encoded PNG image as data URI
    """
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_L,
        box_size=10,
        border=4,
    )
    qr.add_data(uri)
    qr.make(fit=True)
    
    img = qr.make_image(fill_color="black", back_color="white")
    
    # Convert to bytes
    img_bytes = BytesIO()
    img.save(img_bytes, format='PNG')
    img_bytes.seek(0)
    
    # Encode to base64
    img_b64 = base64.b64encode(img_bytes.getvalue()).decode('utf-8')
    
    return f"data:image/png;base64,{img_b64}"


def verify_totp_code(secret: str, code: str, valid_window: int = 1) -> bool:
    """
    Verify a 6-digit TOTP code.
    
    Args:
        secret: Base32-encoded TOTP secret
        code: 6-digit code to verify
        valid_window: Allow ±N time windows (30s each)
        
    Returns:
        bool: True if code is valid
    """
    try:
        totp = pyotp.TOTP(secret)
        # valid_window allows for clock drift
        return totp.verify(code, valid_window=valid_window)
    except Exception:
        return False


def generate_backup_codes(count: int = 8) -> List[str]:
    """
    Generate backup codes for account recovery.
    
    Args:
        count: Number of codes to generate (default 8)
        
    Returns:
        list[str]: List of backup codes in format "XXXX-XXXX"
    """
    codes = []
    for _ in range(count):
        # Generate 8 random characters (uppercase alphanumeric)
        code_part1 = ''.join(secrets.choice('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') for _ in range(4))
        code_part2 = ''.join(secrets.choice('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') for _ in range(4))
        codes.append(f"{code_part1}-{code_part2}")
    return codes


def hash_backup_code(code: str) -> str:
    """
    Hash a backup code using SHA-256.
    
    Args:
        code: Backup code to hash
        
    Returns:
        str: SHA-256 hex digest
    """
    return hashlib.sha256(code.encode()).hexdigest()


def verify_backup_code(code: str, hashed_codes: List[str]) -> Tuple[bool, List[str]]:
    """
    Verify a backup code and remove it from the list if valid.
    
    Args:
        code: Backup code to verify
        hashed_codes: List of hashed backup codes
        
    Returns:
        tuple[bool, list[str]]: (is_valid, remaining_codes_after_removal)
    """
    code_hash = hash_backup_code(code)
    
    if code_hash in hashed_codes:
        # Remove the used code
        remaining = [c for c in hashed_codes if c != code_hash]
        return True, remaining
    
    return False, hashed_codes
