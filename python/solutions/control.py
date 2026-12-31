def forge(oracle) -> dict:
    v = oracle.shares()
    # Control: add D to every share you hold. They no longer lie on any
    # polynomial of degree < 3 together with the honest shares.
    return {"shares": {x: (y + v["shift"]) % v["p"] for x, y in v["yours"].items()}}
