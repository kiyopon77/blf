from app.schemas.broker import BrokerBase
from app.schemas.customer import CustomerBase, CustomerUpdate


def test_legacy_blank_customer_email_is_normalized() -> None:
    customer = CustomerBase(society_id=1, email="")
    assert customer.email is None


def test_legacy_blank_broker_email_is_normalized() -> None:
    broker = BrokerBase(society_id=1, user_id=1, email="")
    assert broker.email is None


def test_legacy_ten_digit_customer_phone_is_normalized() -> None:
    customer = CustomerUpdate(phone="9811075892")
    assert customer.phone == "+91 98110 75892"
