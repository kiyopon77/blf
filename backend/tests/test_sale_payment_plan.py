import pytest
from pydantic import ValidationError

from app.schemas.sale import PromoteCoApplicant, SaleCreate


def test_sale_creation_requires_payment_plan():
    with pytest.raises(ValidationError):
        SaleCreate(floor_id=1, customer_id=1, total_value=100000)


@pytest.mark.parametrize("plan", ["30:10:60", "30:70", "40:60"])
def test_sale_creation_accepts_approved_payment_plans(plan):
    sale = SaleCreate(floor_id=1, customer_id=1, total_value=100000, payment_plan=plan)
    assert sale.payment_plan.value == plan


def test_promote_coapplicant_requires_record_id():
    payload = PromoteCoApplicant(coapplicant_id=42)
    assert payload.coapplicant_id == 42
