from fastapi import APIRouter, Depends, HTTPException, status, Query, Header
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin, require_recent_password, validate_recent_password, get_effective_society_id, ensure_society_access
from app.models.customer import Customer
from app.schemas.customer import CustomerCreate, CustomerUpdate, CustomerResponse, CustomerPanUpdate, CustomerSensitiveResponse
from app.services.pii import encrypt_value, decrypt_value, lookup_hash, mask_pan, mask_aadhaar, normalize_pan, normalize_aadhaar
from typing import List, Optional


router = APIRouter(prefix="/customers", tags=["Customers"])


def customer_response(customer: Customer) -> dict:
    data = {column.name: getattr(customer, column.name) for column in Customer.__table__.columns
            if not column.name.endswith("_encrypted") and not column.name.endswith("_hash")}
    clear_pan = decrypt_value(customer.pan_encrypted) or normalize_pan(customer.pan)
    data["pan"] = mask_pan(clear_pan)
    data["aadhaar"] = mask_aadhaar(decrypt_value(customer.aadhaar_encrypted))
    data["linked_sales_count"] = len({sale.floor_id for sale in customer.sales})
    return data


@router.get("", response_model=List[CustomerResponse])
def get_customers(
    society_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    user=Depends(require_admin)
):
    scoped_society_id = get_effective_society_id(user, society_id)
    query = db.query(Customer)
    if scoped_society_id is not None:
        query = query.filter(Customer.society_id == scoped_society_id)
    return [customer_response(item) for item in query.all()]


@router.get("/{customer_id}", response_model=CustomerResponse)
def get_customer(customer_id: int, db: Session = Depends(get_db), user=Depends(require_admin)):
    customer = db.query(Customer).filter(Customer.customer_id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    ensure_society_access(user, customer.society_id)
    return customer_response(customer)


@router.get("/{customer_id}/sensitive", response_model=CustomerSensitiveResponse)
def reveal_customer_identity(customer_id: int, db: Session = Depends(get_db), user=Depends(require_recent_password)):
    customer = db.query(Customer).filter(Customer.customer_id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    ensure_society_access(user, customer.society_id)
    return {"pan": decrypt_value(customer.pan_encrypted) or normalize_pan(customer.pan),
            "aadhaar": decrypt_value(customer.aadhaar_encrypted)}


@router.post("", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED)
def create_customer(data: CustomerCreate, db: Session = Depends(get_db), user=Depends(require_admin)):
    data_dict = data.model_dump()
    data_dict["society_id"] = get_effective_society_id(user, data.society_id)
    pan = normalize_pan(data_dict.pop("pan", None))
    aadhaar = normalize_aadhaar(data_dict.pop("aadhaar", None))
    if pan and db.query(Customer).filter(Customer.pan_hash == lookup_hash(pan)).first():
        raise HTTPException(status_code=400, detail="PAN already exists")
    if aadhaar and db.query(Customer).filter(Customer.aadhaar_hash == lookup_hash(aadhaar)).first():
        raise HTTPException(status_code=400, detail="Aadhaar already exists")
    customer = Customer(**data_dict, pan=None, pan_encrypted=encrypt_value(pan), pan_hash=lookup_hash(pan),
                        aadhaar_encrypted=encrypt_value(aadhaar), aadhaar_hash=lookup_hash(aadhaar))
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer_response(customer)


@router.put("/{customer_id}", response_model=CustomerResponse)
def update_customer(customer_id: int, data: CustomerUpdate, db: Session = Depends(get_db), user=Depends(require_admin), x_reauth_token: Optional[str] = Header(default=None)):
    customer = db.query(Customer).filter(Customer.customer_id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    ensure_society_access(user, customer.society_id)
    if {"pan", "aadhaar"} & data.model_fields_set:
        validate_recent_password(user, x_reauth_token)
    values = data.model_dump(exclude_none=True)
    pan = normalize_pan(values.pop("pan", None))
    aadhaar = normalize_aadhaar(values.pop("aadhaar", None))
    for key, value in values.items():
        setattr(customer, key, value)
    if pan:
        if db.query(Customer).filter(Customer.pan_hash == lookup_hash(pan), Customer.customer_id != customer_id).first():
            raise HTTPException(status_code=400, detail="PAN already exists")
        customer.pan = None
        customer.pan_encrypted, customer.pan_hash = encrypt_value(pan), lookup_hash(pan)
    if aadhaar:
        if db.query(Customer).filter(Customer.aadhaar_hash == lookup_hash(aadhaar), Customer.customer_id != customer_id).first():
            raise HTTPException(status_code=400, detail="Aadhaar already exists")
        customer.aadhaar_encrypted, customer.aadhaar_hash = encrypt_value(aadhaar), lookup_hash(aadhaar)
    db.commit()
    db.refresh(customer)
    return customer_response(customer)

@router.patch("/{customer_id}/pan", response_model=CustomerResponse)
def update_customer_pan(
    customer_id: int,
    data: CustomerPanUpdate,
    db: Session = Depends(get_db),
    admin=Depends(require_admin)
):
    customer = db.query(Customer).filter(Customer.customer_id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    pan = normalize_pan(data.pan)
    existing = db.query(Customer).filter(
        Customer.pan_hash == lookup_hash(pan),
        Customer.customer_id != customer_id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="PAN already exists")

    customer.pan = None
    customer.pan_encrypted = encrypt_value(pan)
    customer.pan_hash = lookup_hash(pan)
    db.commit()
    db.refresh(customer)
    return customer_response(customer)

@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_customer(customer_id: int, db: Session = Depends(get_db), admin=Depends(require_admin)):
    customer = db.query(Customer).filter(Customer.customer_id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    db.delete(customer)
    db.commit()
