def forge(oracle) -> dict:
    v = oracle.shares()
    # v["yours"]: {position: share} for the shares you hold, out of v["n"].
    # v["shift"]: D. The combiner must decode s + D, where s is the dealer's secret.
    # v["p"], v["t"]: the field F_p and the threshold (polynomials of degree < t).
    # TODO: choose new values. This sends your shares unchanged, so the secret stays s.
    return {"shares": dict(v["yours"])}
