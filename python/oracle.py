"""Public constructor."""

from labkit.game import ShiftGame


def create_game(exercise="one-share", random_bytes=None):
    """Create one fresh game: you hold some of the shares."""
    return ShiftGame(exercise) if random_bytes is None else ShiftGame(exercise, random_bytes)


__all__ = ["create_game"]
