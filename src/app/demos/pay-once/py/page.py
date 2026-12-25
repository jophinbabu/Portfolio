"""What the web page calls. Everything goes out as JSON."""
import json

import world


def answer(result, db):
    result["why"] = {seller: world.why(db, seller) for seller in world.SELLERS}
    db.close()
    return json.dumps(result)


def play(troubles):
    return answer(*world.play(set(troubles)))


def play_file(text):
    return answer(*world.play_file(text))


def attack(first, count):
    results = [world.attack(seed) for seed in range(first, first + count)]
    return json.dumps({
        "quick": "".join("1" if r["quick"] else "0" for r in results),
        "careful": "".join("1" if r["careful"] else "0" for r in results),
        "last": results[-1]["tricks"],
    })


def find_speed():
    return json.dumps(world.find_speed())
