"""The pretend world around the two jobs: a bank, a machine that can stop, and the files."""
import csv
import io
import random
import sqlite3
import time

import careful
import quick
from money import VAT, part, split_sale

SELLERS = ("lamp shop", "kettle shop", "toy shop")
WEEK, WEEK_BEFORE = "2026-12-23", "2026-12-16"
COLUMNS = ("order", "kind", "seller", "item", "price", "fee_percent", "delivery")

FILE_BEFORE = """\
3897,sale,lamp shop,Reading lamp,96.00,15,8.50
3902,sale,toy shop,Wooden train,175.00,14,10.50
3911,sale,kettle shop,Travel kettle,82.00,15,9.50
"""
FILE = """\
4101,sale,lamp shop,Brass lamp,189.00,15,10.50
4102,sale,kettle shop,Steel kettle,149.00,15,9.50
4103,sale,toy shop,Building blocks,210.00,14,12.50
4104,sale,toy shop,Puzzle box,96.00,14,8.50
4105,sale,lamp shop,Paper lantern,72.50,15,7.50
4106,sale,kettle shop,Tea strainer,38.00,15,7.50
4107,sale,toy shop,Kite,64.00,14,7.50
4108,sale,lamp shop,Desk lamp,245.00,15,11.00
4109,sale,kettle shop,Glass teapot,118.00,15,9.50
4110,sale,toy shop,Toy crane,320.00,14,12.50
"""
OLD_RETURN = "3902,return,toy shop,Wooden train,,,\n"
TROUBLES = ("twice", "cut", "price", "empty", "repeat", "return")


class PowerCut(Exception):
    """The machine stops. What was not saved is lost, and the bank keeps the money."""


class Bank:
    """A transfer can carry a name. The bank pays the same name only once."""

    def __init__(self):
        self.names, self.transfers, self.steps_left = set(), [], None

    def send(self, seller, amount, name=None):
        if amount <= 0:
            raise ValueError(f"the bank refused a transfer of {amount / 100:.2f}")
        is_new = name is None or name not in self.names
        if is_new:
            self.transfers.append((seller, amount))
            self.names.add(name)
        self.step()
        return is_new

    def step(self):
        if self.steps_left is not None:
            self.steps_left -= 1
            if self.steps_left <= 0:
                self.steps_left = None
                raise PowerCut

    def paid(self):
        return {name: sum(a for s, a in self.transfers if s == name) for name in SELLERS}


class Machine:
    """The database of the careful job, on a machine that can stop at any step."""

    def __init__(self, bank):
        self.db, self.bank = sqlite3.connect(":memory:"), bank
        self.db.executescript(careful.TABLES)
        self.db.executemany("INSERT INTO seller VALUES (?)", [(s,) for s in SELLERS])
        self.db.commit()

    def execute(self, *args):
        self.bank.step()
        return self.db.execute(*args)

    def __enter__(self):
        return self.db.__enter__()

    def __exit__(self, *problem):
        return self.db.__exit__(*problem)


def read_file(text):
    rows = []
    for cells in csv.reader(io.StringIO(text)):
        if any(cell.strip() for cell in cells):
            cells = [cell.strip() for cell in cells] + [""] * len(COLUMNS)
            rows.append(dict(zip(COLUMNS, cells)))
    return rows


def careful_job(rows_before):
    """The careful job already paid the week before, so it remembers those orders."""
    before = Bank()
    machine = Machine(before)
    if rows_before:
        careful.pay_week(machine, before, WEEK_BEFORE, rows_before)
    machine.bank = Bank()
    return machine, lambda rows: careful.pay_week(machine, machine.bank, WEEK, rows)


def quick_job():
    bank = Bank()
    return bank, lambda rows: quick.pay_week(bank, rows)


def work(bank, job, files, cuts=(), extra_runs=0, tries=4):
    """
    What a scheduler does: if the job fails, start it again. If it says done, stop.
    `files` is what the job finds at each try. The last one stays.
    """
    story, files, cuts = [], list(files), list(cuts)

    def run(rows):
        start = len(bank.transfers)
        bank.steps_left = cuts.pop(0) if cuts and rows else None
        try:
            said, end = job(rows), "done"
        except PowerCut:
            said, end = "", "cut"
        except careful.Stop as reason:
            said, end = str(reason), "stopped"
        except Exception as problem:
            said, end = f"{type(problem).__name__}: {problem}", "crashed"
        bank.steps_left = None
        story.append({"said": said, "end": end, "sent": bank.transfers[start:]})
        return end

    for _ in range(tries):
        end = run(files.pop(0) if len(files) > 1 else files[0])
        if end == "done":
            break
        if end == "crashed" and len(files) == 1 and not cuts:
            break                            # the same file would crash again
    for _ in range(extra_runs):
        run(files[-1])
    return story


def play(troubles):
    """The page calls this. Both jobs get the same trouble."""
    text = FILE
    if "price" in troubles:
        text = text.replace(",149.00,", ",,")
    if "repeat" in troubles:
        text += FILE.splitlines()[0] + "\n"
    if "return" in troubles:
        text += OLD_RETURN
    files = ([[]] if "empty" in troubles else []) + [read_file(text)]

    wanted = {s: 0 for s in SELLERS}
    for row in read_file(FILE):
        if not ("price" in troubles and row["order"] == "4102"):
            wanted[row["seller"]] += worth(row)
    if "return" in troubles:
        wanted["toy shop"] -= refund(read_file(FILE_BEFORE)[1])

    machine, job = careful_job(read_file(FILE_BEFORE))
    bank, fast = quick_job()
    again = 1 if "twice" in troubles else 0
    result = {"wanted": wanted}
    # The cut comes right after the second transfer: the money is gone, nothing is noted.
    for name, its_bank, its_job in (("quick", bank, fast), ("careful", machine.bank, job)):
        cuts = [steps_until(name, files[-1], transfers=2)] if "cut" in troubles else []
        story = work(its_bank, its_job, files, cuts, again)
        result[name] = {"story": story, "paid": its_bank.paid()}
    result["careful"]["held"] = machine.db.execute(
        "SELECT order_nr, kind, seller, reason FROM held ORDER BY order_nr").fetchall()
    return result, machine.db


def steps_until(name, rows, transfers):
    """Count the steps a healthy run needs before the bank has sent this many transfers."""
    if name == "quick":
        return transfers
    machine, job = careful_job(read_file(FILE_BEFORE))
    seen, count = [], [0]
    send, step = machine.bank.send, machine.bank.step

    def counted():
        count[0] += 1
        step()

    def watched(*args):
        is_new = send(*args)
        seen.append(count[0])
        return is_new

    machine.bank.step, machine.bank.send = counted, watched
    job(rows)
    machine.db.close()
    return seen[transfers - 1]


def play_file(text):
    """The visitor wrote this file. There is no right answer to compare with."""
    rows = read_file(text)
    machine, job = careful_job(read_file(FILE_BEFORE))
    bank, fast = quick_job()
    result = {
        "quick": {"story": work(bank, fast, [rows]), "paid": bank.paid()},
        "careful": {"story": work(machine.bank, job, [rows]), "paid": machine.bank.paid()},
    }
    result["careful"]["held"] = machine.db.execute(
        "SELECT order_nr, kind, seller, reason FROM held ORDER BY order_nr").fetchall()
    return result, machine.db


# The referee has its own sums, so it does not trust either job.

def worth(row):
    price, fee, delivery, fee_vat, delivery_vat = split_sale(row)
    return price - fee - delivery - fee_vat - delivery_vat


def refund(row):
    price, fee, *_ = split_sale(row)
    return price - fee - part(fee, VAT)


def random_file(r, first_order, size):
    return [dict(zip(COLUMNS, (
        str(first_order + n), "sale", r.choice(SELLERS), "Thing",
        f"{r.randint(2000, 40000) / 100:.2f}", r.choice(("5", "14", "15", "27")),
        f"{r.randint(500, 1500) / 100:.2f}"))) for n in range(size)]


TRICKS = ("send some rows twice", "send an order that was paid last week again",
          "send a paid order again with a new price", "remove a price", "write nonsense as a price", "send one order with two prices",
          "return some orders", "return an order nobody knows",
          "name a seller nobody knows", "send an empty file first",
          "stop the machine at a random step", "stop the machine twice",
          "run the job again and again", "shuffle the rows")


def attack(seed):
    """
    One random attack on both jobs. A job is wrong if any seller got the wrong
    amount. The careful job is also wrong if a bad row is not on hold.
    """
    r = random.Random(seed)
    before = random_file(r, 3000, r.randint(1, 6))
    rows = random_file(r, 4000, r.randint(1, 9))
    tricks = r.sample(TRICKS, r.randint(1, 4))
    fresh = {row["order"]: row for row in rows}
    returns, broken, ask, files, cuts, extra_runs = [], set(), set(), [], [], 0

    def new_price(row):
        return {**row, "price": "9.00" if row["price"] != "9.00" else "8.00"}

    for trick in tricks:
        number = TRICKS.index(trick)
        if number == 0:
            rows += [dict(r.choice(rows)) for _ in range(r.randint(1, 3))]
        elif number == 1:
            rows.append(dict(r.choice(before)))
        elif number == 2:
            rows.append(new_price(r.choice(before)))
            ask.add(rows[-1]["order"])
        elif number in (3, 4):
            victim = r.choice(sorted(fresh))
            bad = "" if number == 3 else r.choice(("N/A", "-20.00", "1,200", "0", "12.345"))
            for row in rows:
                if row["order"] == victim:
                    row["price"] = bad
            broken.add(victim)
        elif number == 5:
            rows.append(new_price(fresh[r.choice(sorted(fresh))]))
            broken.add(rows[-1]["order"])
        elif number == 6:
            sold = before + list(fresh.values())
            returns += [dict(row) for row in r.sample(sold, r.randint(1, min(3, len(sold))))]
        elif number == 7:
            rows.append(dict.fromkeys(COLUMNS, "") | {"order": "9999", "kind": "return", "seller": "toy shop"})
            ask.add("9999")
        elif number == 8:
            rows.append(random_file(r, 5000, 1)[0] | {"seller": "ghost shop"})
            ask.add("5000")
        elif number == 9:
            files.append([])
        elif number == 10:
            cuts.append(r.randint(1, 60))
        elif number == 11:
            cuts += [r.randint(1, 60), r.randint(1, 60)]
        elif number == 12:
            extra_runs = r.randint(1, 3)

    rows += [{**row, "kind": "return", "price": "", "fee_percent": "", "delivery": ""} for row in returns]
    if TRICKS[13] in tricks:
        r.shuffle(rows)

    wanted = dict.fromkeys(SELLERS, 0)
    for order, row in fresh.items():
        if order not in broken:
            wanted[row["seller"]] += worth(row)
    for row in returns:
        if row["order"] in broken:
            ask.add(row["order"])
        else:
            wanted[row["seller"]] -= refund(row)
    wanted = {seller: max(amount, 0) for seller, amount in wanted.items()}

    machine, job = careful_job(before)
    bank, fast = quick_job()
    work(bank, fast, files + [rows], cuts, extra_runs, tries=8)
    work(machine.bank, job, files + [rows], cuts, extra_runs, tries=8)
    held = {order for order, in machine.db.execute("SELECT order_nr FROM held")}
    machine.db.close()
    return {
        "tricks": tricks,
        "quick": bank.paid() == wanted,
        "careful": machine.bank.paid() == wanted and broken | ask <= held,
    }


# Why did this seller get this amount?

def why(db, seller):
    lines = db.execute(
        "SELECT order_nr, kind, item, price, fee, delivery, vat, amount FROM line"
        " WHERE payout = ? ORDER BY kind DESC, order_nr", (f"{WEEK} {seller}",)).fetchall()
    held = db.execute(
        "SELECT order_nr, reason FROM held WHERE seller = ? ORDER BY order_nr", (seller,)).fetchall()
    return {"lines": lines, "held": held}


def find_speed():
    """Find one seller's lines among 200,000 others, with the index and without it."""
    db = sqlite3.connect(":memory:")
    db.executescript(careful.TABLES)
    db.execute("""
        WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 200000)
        INSERT INTO line (order_nr, kind, seller, item, price, fee, delivery, vat, payout)
        SELECT i, 'sale', 'shop ' || (i % 800), 'Thing', 9000, 1350, 950, 115,
               'week ' || (i % 52) || ' shop ' || (i % 800) FROM n""")
    question = "SELECT order_nr, amount FROM line {} WHERE payout = 'week 7 shop 59'"

    def milliseconds(how, times):
        start = time.perf_counter()
        for _ in range(times):
            found = db.execute(question.format(how)).fetchall()
        return (time.perf_counter() - start) * 1000 / times, len(found)

    fast, found = milliseconds("INDEXED BY line_by_payout", 200)
    slow, same = milliseconds("NOT INDEXED", 3)
    db.close()
    return {"rows": 200000, "found": found, "fast": fast, "slow": slow, "same": found == same}
