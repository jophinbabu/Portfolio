"""The quick version. It is short, and it is right when nothing goes wrong."""
from collections import defaultdict

from money import split_sale


def pay_week(bank, rows):
    earned = {}
    totals = defaultdict(int)

    for row in rows:
        if row["kind"] == "sale":
            price, fee, delivery, fee_vat, delivery_vat = split_sale(row)
            earned[row["order"]] = price - fee - fee_vat
            totals[row["seller"]] += price - fee - delivery - fee_vat - delivery_vat

    for row in rows:
        if row["kind"] == "return":
            totals[row["seller"]] -= earned.get(row["order"], 0)

    for seller, amount in totals.items():
        bank.send(seller, amount)

    return f"Done. Sellers paid: {len(totals)}."
