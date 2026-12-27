/** The rule of plan B in Python. A test runs it against the TypeScript version. */
export const PYTHON = `def wanted(sent, sold, last_sale, share_by):
    """How many people wanted one that day?"""
    if last_sale is None:       # the shelf never ran empty
        return sold
    people = (sold - 1) / share_by(last_sale)
    return max(sold, min(people, 3 * sent))

def send_tomorrow(last_14_days, extra=0):
    return round(sum(last_14_days) / 14 + extra)`;
