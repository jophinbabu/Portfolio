"""
The careful version. It pays every seller once for one week.

Run it twice, stop it at any step, or give it a broken file:
no seller is paid twice, and no row disappears without a reason.
"""
from collections import defaultdict

from money import VAT, part, split_sale

TABLES = """
CREATE TABLE seller (name TEXT PRIMARY KEY);

CREATE TABLE line (              -- one sale or one return
  order_nr TEXT, kind TEXT, seller TEXT NOT NULL, item TEXT NOT NULL,
  price INTEGER NOT NULL, fee INTEGER NOT NULL,
  delivery INTEGER NOT NULL, vat INTEGER NOT NULL,
  amount INTEGER GENERATED ALWAYS AS (price - fee - delivery - vat) STORED,
  payout TEXT,                   -- empty until it is paid out
  PRIMARY KEY (order_nr, kind));
CREATE INDEX line_by_payout ON line (payout, seller);

CREATE TABLE held (              -- rows that a person must look at
  order_nr TEXT, kind TEXT, seller TEXT NOT NULL, reason TEXT NOT NULL,
  PRIMARY KEY (order_nr, kind));

CREATE TABLE payout (            -- one seller, one week, one row
  name TEXT PRIMARY KEY, seller TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0), sent INTEGER NOT NULL DEFAULT 0);
"""


class Stop(Exception):
    """The job refuses to go on, and says why."""


def pay_week(db, bank, week, rows):
    if not rows:
        raise Stop("The file is empty, so I paid nobody. Please check the export.")

    with db:                     # all of this is saved, or none of it
        save_rows(db, rows)
        make_payouts(db, week)

    waiting = db.execute("SELECT name, seller, amount FROM payout WHERE sent = 0").fetchall()
    paid = 0
    for name, seller, amount in waiting:
        paid += bank.send(seller, amount, name)  # same name, paid once
        with db:
            db.execute("UPDATE payout SET sent = 1 WHERE name = ?", (name,))

    return f"Done. Sellers paid: {paid}." if paid else "Done. Nothing left to pay."


def save_rows(db, rows):
    versions = defaultdict(list)
    for row in rows:
        same_order = versions[row["order"], row["kind"]]
        if row not in same_order:            # the same row twice counts once
            same_order.append(row)

    sales_first = sorted(versions.items(), key=lambda entry: entry[0][1] != "sale")
    for (order, kind), found in sales_first:
        try:
            line = read_line(db, kind, found)
            save_line(db, order, kind, line)
        except ValueError as reason:         # do not guess, ask a person
            seller = found[0]["seller"]
            db.execute("INSERT OR REPLACE INTO held VALUES (?, ?, ?, ?)",
                       (order, kind, seller, str(reason)))


def read_line(db, kind, found):
    row = found[0]
    if len(found) > 1:
        raise ValueError("it came twice with different numbers")
    if kind == "return":
        return undo_sale(db, row)
    if kind != "sale":
        raise ValueError(f"{kind!r} is not a sale or a return")
    if not db.execute("SELECT 1 FROM seller WHERE name = ?", (row["seller"],)).fetchone():
        raise ValueError(f"there is no seller called {row['seller']!r}")
    price, fee, delivery, fee_vat, delivery_vat = split_sale(row)
    return row["seller"], row["item"], price, fee, delivery, fee_vat + delivery_vat


def undo_sale(db, row):
    """Take back the price, give back the fee. The delivery was done, so it stays."""
    sale = db.execute(
        "SELECT seller, item, price, fee FROM line WHERE order_nr = ? AND kind = 'sale'",
        (row["order"],)).fetchone()
    if sale is None:
        raise ValueError("there is no sale for this return")
    seller, item, price, fee = sale
    if row["seller"] != seller:
        raise ValueError(f"the sale belongs to {seller!r}")
    return seller, item, -price, -fee, 0, -part(fee, VAT)


def save_line(db, order, kind, line):
    saved = db.execute(
        "SELECT seller, item, price, fee, delivery, vat FROM line WHERE order_nr = ? AND kind = ?",
        (order, kind)).fetchone()
    if saved is None:
        db.execute(
            "INSERT INTO line (order_nr, kind, seller, item, price, fee, delivery, vat)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?)", (order, kind, *line))
        db.execute("DELETE FROM held WHERE order_nr = ? AND kind = ?", (order, kind))
    elif saved != line:
        raise ValueError("it was already counted with other numbers")


def make_payouts(db, week):
    # First, every open line joins a payout. A seller who owes more than
    # they earned gets no payout, and the lines wait for next week.
    db.execute("""
        UPDATE line SET payout = :week || ' ' || seller
        WHERE payout IS NULL
          AND :week || ' ' || seller NOT IN (SELECT name FROM payout)
          AND seller IN (SELECT seller FROM line WHERE payout IS NULL
                         GROUP BY seller HAVING SUM(amount) > 0)""", {"week": week})
    # Then the payout is the sum of its lines, so the two always agree.
    db.execute("""
        INSERT INTO payout (name, seller, amount)
        SELECT payout, seller, SUM(amount) FROM line
        WHERE payout IS NOT NULL AND payout NOT IN (SELECT name FROM payout)
        GROUP BY payout, seller""")
