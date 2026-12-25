"""Run with: python -m unittest test_jobs"""
import itertools
import unittest

import careful
import world
from money import split_sale, to_fils


def paid(troubles, job):
    result, db = world.play(set(troubles))
    db.close()
    return result[job]["paid"], result["wanted"]


def late_price_is_paid_next_week():
    machine, job = world.careful_job(world.read_file(world.FILE_BEFORE))
    good = world.read_file(world.FILE)
    job(world.read_file(world.FILE.replace(",149.00,", ",,")))
    job(good)                                            # too late for this week
    first = machine.bank.paid()["kettle shop"]
    careful.pay_week(machine, machine.bank, "2026-12-30", good)
    second = machine.bank.paid()["kettle shop"] - first
    held = machine.db.execute("SELECT COUNT(*) FROM held").fetchone()[0]
    machine.db.close()
    return second == world.worth(good[1]) and held == 0


class Money(unittest.TestCase):
    def test_a_sale_checked_by_hand(self):
        # 189.00, 15% fee is 28.35, delivery 10.50, VAT 1.4175 and 0.525
        row = {"price": "189.00", "fee_percent": "15", "delivery": "10.50"}
        self.assertEqual(split_sale(row), (18900, 2835, 1050, 142, 53))

    def test_half_a_fils_rounds_up(self):
        row = {"price": "10.00", "fee_percent": "15", "delivery": "0.10"}
        self.assertEqual(split_sale(row), (1000, 150, 10, 8, 1))

    def test_things_that_are_not_a_price(self):
        for text in (None, "", " ", "N/A", "-20.00", "1,200", "12.345", "1e5", "nan", "٣٥", "99999999"):
            with self.subTest(text), self.assertRaises(ValueError):
                to_fils(text)


class Troubles(unittest.TestCase):
    def test_both_jobs_agree_on_a_good_day(self):
        for job in ("quick", "careful"):
            got, wanted = paid([], job)
            self.assertEqual(got, wanted)

    def test_careful_is_right_in_all_64_mixes(self):
        for size in range(len(world.TROUBLES) + 1):
            for mix in itertools.combinations(world.TROUBLES, size):
                with self.subTest(mix):
                    got, wanted = paid(mix, "careful")
                    self.assertEqual(got, wanted)

    def test_quick_is_wrong_with_each_single_trouble(self):
        for trouble in world.TROUBLES:
            with self.subTest(trouble):
                got, wanted = paid([trouble], "quick")
                self.assertNotEqual(got, wanted)

    def test_the_missing_price_is_on_hold_with_a_reason(self):
        result, _ = world.play({"price"})
        self.assertEqual(result["careful"]["held"], [("4102", "sale", "kettle shop", "the price is missing")])

    def test_an_empty_file_is_never_called_done(self):
        result, _ = world.play({"empty"})
        self.assertEqual(result["careful"]["story"][0]["end"], "stopped")
        self.assertEqual(result["quick"]["story"][0]["end"], "done")

    def test_the_power_cut_comes_after_two_transfers(self):
        result, _ = world.play({"cut"})
        for job in ("quick", "careful"):
            first = result[job]["story"][0]
            self.assertEqual((first["end"], len(first["sent"])), ("cut", 2))


class Books(unittest.TestCase):
    def setUp(self):
        self.machine, self.job = world.careful_job(world.read_file(world.FILE_BEFORE))
        self.db = self.machine.db

    def test_a_payout_is_the_sum_of_its_lines(self):
        self.job(world.read_file(world.FILE + world.OLD_RETURN))
        wrong = self.db.execute(
            "SELECT name FROM payout p WHERE amount <> "
            "(SELECT SUM(amount) FROM line WHERE payout = p.name)").fetchall()
        self.assertEqual(wrong, [])

    def test_a_price_that_arrives_late_is_paid_next_week(self):
        self.assertTrue(late_price_is_paid_next_week())

    def test_a_seller_who_owes_waits_for_next_week(self):
        self.job(world.read_file("3902,return,toy shop,,,,\n4104,sale,toy shop,Puzzle,96.00,14,8.50"))
        self.assertEqual(self.machine.bank.paid()["toy shop"], 0)
        self.assertEqual(self.db.execute(
            "SELECT COUNT(*) FROM line WHERE payout IS NULL").fetchone(), (2,))

    def test_text_in_a_file_is_never_run_as_sql(self):
        self.job(world.read_file("1'; DROP TABLE line; --,sale,toy shop,x,10.00,14,1.00"))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM line").fetchone(), (4,))

    def test_why_adds_up_to_the_transfer(self):
        result, db = world.play({"return"})
        for seller in world.SELLERS:
            total = sum(line[-1] for line in world.why(db, seller)["lines"])
            self.assertEqual(total, result["careful"]["paid"][seller])


class Attacks(unittest.TestCase):
    def test_two_thousand_random_attacks(self):
        for seed in range(2000):
            result = world.attack(seed)
            self.assertTrue(result["careful"], (seed, result["tricks"]))

    def test_every_bug_i_put_in_is_found(self):
        """A test that never fails proves nothing, so break the job on purpose."""
        source = open(careful.__file__, encoding="utf-8").read()
        for good, bad in (
            ("bank.send(seller, amount, name)", "bank.send(seller, amount)"),
            ("SET sent = 1", "SET sent = 0"),
            ("if row not in same_order:", "if True:"),
            ("if len(found) > 1:", "if False:"),
            ("elif saved != line:", "elif False:"),
            ("HAVING SUM(amount) > 0", ""),
            ('key=lambda entry: entry[0][1] != "sale"', 'key=lambda entry: entry[0][1] == "sale"'),
            ("    if not rows:\n        raise Stop", "    if not rows:\n        return 'Done.'\n        raise Stop"),
            ("return seller, item, -price, -fee, 0,", "return seller, item, -price, 0, 0,"),
            ("AND :week || ' ' || seller NOT IN (SELECT name FROM payout)", ""),
        ):
            self.assertIn(good, source)
            broken = compile(source.replace(good, bad), "broken", "exec")
            healthy = dict(careful.__dict__)
            exec(broken, careful.__dict__)
            try:
                self.assertTrue(self.somebody_notices(), f"nobody noticed: {good}")
            finally:
                careful.__dict__.update(healthy)

    @staticmethod
    def somebody_notices():
        try:
            return not (all(world.attack(seed)["careful"] for seed in range(400))
                        and late_price_is_paid_next_week())
        except Exception:
            return True


if __name__ == "__main__":
    unittest.main()
