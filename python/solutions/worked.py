def forge(oracle) -> dict:
    v = oracle.shares()
    p, n, d = v["p"], v["n"], v["shift"]
    # Move every share you hold to f + c(x - a)(x - b): a polynomial that still
    # agrees with the honest shares at a and b, and whose value at 0 is s + c·a·b.
    a, b = n - 1, n
    c = d * pow(a * b, -1, p) % p
    shares = {}
    for x, y in v["yours"].items():
        X = int(x)
        shares[x] = (y + c * (X - a) * (X - b)) % p
    return {"shares": shares}
