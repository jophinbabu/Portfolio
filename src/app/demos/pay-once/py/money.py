"""Money is counted in fils, as whole numbers. 100 fils is 1 dirham."""
import re
from decimal import ROUND_HALF_UP, Decimal

VAT = Decimal("0.05")


def to_fils(text):
    """'189.00' becomes 18900. Anything that is not a price stops here."""
    text = (text or "").strip()
    if not text:
        raise ValueError("the price is missing")
    if not re.fullmatch(r"[0-9]{1,7}(\.[0-9]{1,2})?", text):
        raise ValueError(f"{text!r} is not a price")
    return int(Decimal(text) * 100)


def part(amount, rate):
    return int((amount * rate).quantize(Decimal(1), ROUND_HALF_UP))


def split_sale(row):
    """Price, marketplace fee, delivery fee and the VAT on each fee."""
    price = to_fils(row["price"])
    if price == 0:
        raise ValueError("the price is zero")
    fee = part(price, Decimal(to_fils(row["fee_percent"])) / 10000)
    delivery = to_fils(row["delivery"])
    return price, fee, delivery, part(fee, VAT), part(delivery, VAT)
