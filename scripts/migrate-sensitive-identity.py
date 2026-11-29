"""Run once after the sensitive identity SQL migration to encrypt legacy PAN values."""
import sys
import os
from pathlib import Path

backend_dir = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(backend_dir))
os.chdir(backend_dir)

from app.core.database import SessionLocal
from app.models.customer import Customer
from app.services.pii import encrypt_value, lookup_hash, normalize_pan


def main() -> None:
    db = SessionLocal()
    try:
        for customer in db.query(Customer).filter(Customer.pan.isnot(None)).all():
            pan = normalize_pan(customer.pan)
            if pan and not customer.pan_encrypted:
                customer.pan_encrypted = encrypt_value(pan)
                customer.pan_hash = lookup_hash(pan)
            customer.pan = None
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
