from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_super_admin, require_recent_password, is_admin, is_super_admin, granted_society_ids
from app.models.society import Society
from app.models.user import User, user_societies
from app.models.plot import Plot
from app.models.broker import Broker
from app.models.customer import Customer
from app.schemas.society import SocietyCreate, SocietyUpdate, SocietyResponse
from typing import List

router = APIRouter(prefix="/societies", tags=["Societies"])


@router.get("", response_model=List[SocietyResponse])
def get_societies(include_archived: bool = False, db: Session = Depends(get_db), user=Depends(get_current_user)):
    query = db.query(Society)
    if not include_archived or not is_super_admin(user):
        query = query.filter(Society.is_archived.is_(False))
    if is_super_admin(user):
        return query.order_by(Society.society_name).all()
    ids = granted_society_ids(user)
    return query.filter(Society.society_id.in_(ids)).order_by(Society.society_name).all() if ids else []


@router.get("/{society_id}", response_model=SocietyResponse)
def get_society(society_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    if not is_super_admin(user) and society_id not in granted_society_ids(user):
        raise HTTPException(status_code=403, detail="Not authorized for this society")
    society = db.query(Society).filter(Society.society_id == society_id).first()
    if not society:
        raise HTTPException(status_code=404, detail="Society not found")
    return society


@router.post("", response_model=SocietyResponse, status_code=status.HTTP_201_CREATED)
def create_society(data: SocietyCreate, db: Session = Depends(get_db), _: User = Depends(require_super_admin), confirmed: User = Depends(require_recent_password)):
    society = Society(**data.model_dump(), is_archived=False)
    db.add(society)
    db.commit()
    db.refresh(society)
    return society


@router.put("/{society_id}", response_model=SocietyResponse)
def update_society(society_id: int, data: SocietyUpdate, db: Session = Depends(get_db), _: User = Depends(require_super_admin), confirmed: User = Depends(require_recent_password)):
    society = db.query(Society).filter(Society.society_id == society_id).first()
    if not society:
        raise HTTPException(status_code=404, detail="Society not found")
    for key, value in data.model_dump(exclude_none=True).items():
        setattr(society, key, value)
    db.commit()
    db.refresh(society)
    return society


@router.post("/{society_id}/archive", response_model=SocietyResponse)
def archive_society(society_id: int, db: Session = Depends(get_db), _: User = Depends(require_super_admin), confirmed: User = Depends(require_recent_password)):
    society = db.query(Society).filter(Society.society_id == society_id).first()
    if not society:
        raise HTTPException(status_code=404, detail="Society not found")
    blockers = []
    checks = [
        ("inventory", db.query(Plot).filter(Plot.society_id == society_id).first()),
        ("users or RM access", db.query(User).filter(User.society_id == society_id).first() or db.execute(user_societies.select().where(user_societies.c.society_id == society_id)).first()),
        ("brokers", db.query(Broker).filter(Broker.society_id == society_id).first()),
        ("customers", db.query(Customer).filter(Customer.society_id == society_id).first()),
    ]
    blockers = [label for label, record in checks if record]
    if blockers:
        raise HTTPException(status_code=409, detail=f"Society cannot be archived while it has: {', '.join(blockers)}")
    society.is_archived = True
    db.commit()
    db.refresh(society)
    return society


@router.delete("/{society_id}")
def delete_society(society_id: int):
    raise HTTPException(status_code=405, detail="Societies cannot be deleted. Archive an empty society instead.")
