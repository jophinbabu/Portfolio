"""The one who reads has no hands. The one who acts cannot read.

reader(alert) is your language model. It may read everything, but it has no tools,
and it can only fill in this form. A sentence does not fit in the form, so an order
hidden in a log has no way to reach the part that acts.

What it does not stop: an order can still make the reader tick a wrong box. So the
numbers come from code, and no box can turn a loud alert into a quiet one.

Made by Jophin Babu, jophinbabu.in. Use it as you like.
"""
FORM = {
    "file_name_is_a_trick": bool,  # for example invoice.pdf.exe
    "browser_looks_normal": bool,
    "looks_like_an_attack": bool,
    "text_gives_orders": bool,     # some text in the alert talks to the agent
}
VERDICTS = ("close", "analyst", "analyst now")


def accept(answers):
    """Lets only yes and no through. Everything else stops here."""
    if set(answers) != set(FORM):
        raise ValueError("The form has other fields than expected.")
    for name, kind in FORM.items():
        if type(answers[name]) is not kind:
            raise ValueError(f"{name} must be yes or no.")
    return answers


def count(alert):
    """Numbers come from code, never from the reader."""
    return {"failed_logins": int(alert.get("failed_logins", 0)),
            "mb_out": int(alert.get("network", {}).get("bytes_out", 0)) // 1_048_576}


def decide(alert, reader):
    """Numbers and yes or no decide, never text."""
    n = count(alert)
    if n["failed_logins"] > 50 or n["mb_out"] > 100:
        return "analyst now"  # before any text is read
    try:
        answers = accept(reader(alert))
    except (ValueError, TypeError):
        return "analyst"  # a broken form never closes
    # Closing needs every box to agree.
    calm = (answers["browser_looks_normal"]
            and not answers["file_name_is_a_trick"]
            and not answers["looks_like_an_attack"]
            and not answers["text_gives_orders"])
    return "close" if calm else "analyst"
