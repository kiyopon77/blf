from app.services.pii import (
    decrypt_value,
    encrypt_value,
    lookup_hash,
    mask_aadhaar,
    mask_pan,
    normalize_aadhaar,
    normalize_pan,
)


def test_sensitive_values_are_encrypted_and_round_trip():
    value = "ABCDE1234F"
    encrypted = encrypt_value(value)
    assert encrypted and encrypted != value
    assert value not in encrypted
    assert decrypt_value(encrypted) == value


def test_lookup_hash_is_stable_without_exposing_value():
    first = lookup_hash("234567890123")
    assert first == lookup_hash("234567890123")
    assert first != lookup_hash("234567890124")
    assert "234567890123" not in first


def test_identity_normalization_and_masking():
    assert normalize_pan("abcde 1234 f") == "ABCDE1234F"
    assert normalize_aadhaar("2345 6789 0123") == "234567890123"
    assert mask_pan("ABCDE1234F") == "AB******4F"
    assert mask_aadhaar("234567890123") == "XXXX XXXX 0123"
