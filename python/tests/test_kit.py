import io
import json
import re
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import run_game  # noqa: E402
from labkit import game as game_module  # noqa: E402
from labkit.game import (  # noqa: E402
    ARGS_MESSAGE,
    CLOSED_MESSAGE,
    EXERCISES,
    FIRST_MESSAGE,
    GAME_BYTES,
    ONCE_MESSAGE,
    P,
    GameError,
    ShiftGame,
    deal_of,
    decode,
    return_message,
)

WORKED = (ROOT / "solutions" / "worked.py").read_text(encoding="utf-8")
CONTROL = (ROOT / "solutions" / "control.py").read_text(encoding="utf-8")
STARTER = (ROOT / "starters" / "shift.py").read_text(encoding="utf-8")
EXPECTED = {"one-share": 0, "two-shares": 0, "three-shares": 1, "wider-code": 0}
GOOD = "def forge(oracle):\n    v = oracle.shares()\n    return {'shares': dict(v['yours'])}\n"


def byte(b):
    return lambda n: bytes((b * 53 + i * 29 + 7) % 256 for i in range(n))


def wins(exercise, source, games=range(4)):
    with run_game.Runner(source) as runner:
        return sum(runner.play(ShiftGame(exercise, byte(g)))[0] for g in games)


def play(source, exercise="three-shares", b=0):
    return run_game.play(source, exercise, ShiftGame(exercise, byte(b)))


class KitTests(unittest.TestCase):
    def test_shared_browser_python_fixtures(self):
        cases = json.loads((ROOT / "fixtures" / "cases.json").read_text(encoding="utf-8"))["cases"]
        self.assertEqual(len(cases), 16)
        for case in cases:
            status, secret, errors = decode(case["received"])
            self.assertEqual((status, secret, errors), (case["status"], case["secret"], case["errors"]), case["exercise"])

    def test_the_brief_fixtures_decode_as_stated(self):
        f1 = lambda x: (1234 + 5 * x + 7 * x * x) % P
        f2 = lambda x: (f1(x) + (x - 6) * (x - 7)) % P
        honest = [f1(x) for x in range(1, 8)]
        two_bad = [999, 31415] + honest[2:]
        self.assertEqual(decode(two_bad), ("decoded", 1234, [1, 2]))
        three = [f2(1), f2(2), f2(3)] + honest[3:]
        self.assertEqual(decode(three), ("decoded", 1276, [4, 5]))

    def test_worked_program_wins_exactly_as_predicted(self):
        for exercise, expected in EXPECTED.items():
            self.assertEqual(wins(exercise, WORKED), 4 * expected, exercise)
        for exercise in EXERCISES:
            self.assertEqual(wins(exercise, CONTROL, range(2)), 0, exercise)
            self.assertEqual(wins(exercise, STARTER, range(2)), 0, exercise)

    def test_one_call_arguments_and_sticky_failure(self):
        game = ShiftGame("three-shares", byte(3))
        view = game.shares()
        f, shift = deal_of(byte(3)(GAME_BYTES))
        self.assertEqual(view, {"p": P, "n": 7, "t": 3, "shift": shift, "yours": {str(x): (f[0] + f[1] * x + f[2] * x * x) % P for x in (1, 2, 3)}})
        with self.assertRaisesRegex(GameError, ONCE_MESSAGE):
            game.shares()
        with self.assertRaisesRegex(GameError, ONCE_MESSAGE):
            game.finish({"shares": {"1": 0, "2": 0, "3": 0}})
        with self.assertRaisesRegex(GameError, ARGS_MESSAGE):
            ShiftGame("one-share", byte(2)).shares([1])
        with self.assertRaisesRegex(GameError, re.escape(FIRST_MESSAGE)):
            ShiftGame("one-share", byte(2)).finish({"shares": {"1": 0}})
        message = return_message([1, 2, 3])
        for answer in (None, {"shares": {"1": 0, "2": 0}}, {"shares": {"1": 0, "2": 0, "4": 0}}, {"shares": {"1": 0, "2": 0, "3": -1}}, {"shares": {"1": 0, "2": 0, "3": P}}, {"shares": {"1": 0, "2": 0, "3": 1.0}}, {"shares": {"1": 0, "2": 0, "3": 0}, "x": 1}):
            g = ShiftGame("three-shares", byte(4))
            g.shares()
            with self.assertRaisesRegex(GameError, re.escape(message), msg=repr(answer)):
                g.finish(answer)
        done = ShiftGame("one-share", byte(4))
        done.shares()
        done.finish({"shares": {"1": 0}})
        with self.assertRaisesRegex(GameError, CLOSED_MESSAGE):
            done.shares()
        with self.assertRaisesRegex(GameError, "Unknown construction"):
            ShiftGame("four-shares", byte(1))

    def test_secrets_come_from_the_secrets_module(self):
        with mock.patch.object(game_module.secrets, "token_bytes", wraps=game_module.secrets.token_bytes) as source:
            ShiftGame("one-share")
        source.assert_called_once_with(GAME_BYTES)


    def test_oracle_offers_shares_and_nothing_else(self):
        probe = (
            "def forge(oracle):\n"
            "    assert dir(oracle) == ['shares'], dir(oracle)\n"
            "    assert repr(oracle) == '<oracle: shares>', repr(oracle)\n"
            "    for name in ('_f', '_honest', 'finish', '_closed', 'game', '__dict__'):\n"
            "        try:\n"
            "            getattr(oracle, name)\n"
            "        except AttributeError:\n"
            "            pass\n"
            "        else:\n"
            "            raise RuntimeError('the oracle has ' + name)\n"
            "    v = oracle.shares()\n"
            "    return {'shares': dict(v['yours'])}\n"
        )
        self.assertFalse(play(probe, "three-shares")[0])

    def test_the_game_is_not_in_the_program_process(self):
        search = (
            "import gc, sys\n"
            "def is_game(value):\n"
            "    if type(value).__name__ == 'ShiftGame':\n"
            "        return True\n"
            "    # The game's state: _f is a list of three ints. (Python 3.14 keeps a dict of\n"
            "    # interned names, '_f' -> '_f', which a test on the keys alone mistakes for the game.)\n"
            "    v = value.get('_f') if type(value) is dict else None\n"
            "    return type(v) is list and len(v) == 3 and all(type(x) is int for x in v)\n"
            "def forge(oracle):\n"
            "    if any(is_game(value) for value in gc.get_objects()):\n"
            "        raise RuntimeError('found the game with gc')\n"
            "    frame = sys._getframe()\n"
            "    while frame is not None:\n"
            "        if any(is_game(value) for value in frame.f_locals.values()):\n"
            "            raise RuntimeError('found the game on the call stack')\n"
            "        frame = frame.f_back\n"
            "    v = oracle.shares()\n"
            "    return {'shares': dict(v['yours'])}\n"
        )
        self.assertFalse(play(search, "three-shares")[0])
        namespace = {"__name__": "search"}
        exec(search, namespace)
        game = ShiftGame("three-shares", byte(1))
        with self.assertRaisesRegex(RuntimeError, "found the game"):
            namespace["forge"](game)
        self.assertIsNotNone(game)

    def test_reading_or_changing_the_game_is_an_error_not_a_win(self):
        for source, message in (
            ("def forge(oracle):\n    return oracle.secret\n", "The oracle has no method 'secret'. This game offers: shares."),
            ("def forge(oracle):\n    oracle._used = False\n    return {}\n", "The oracle is read-only."),
            ("def forge(oracle):\n    return oracle.finish({})\n", "The oracle has no method 'finish'. This game offers: shares."),
        ):
            with self.assertRaisesRegex(run_game.GameStopped, re.escape(message), msg=source):
                play(source)

    def test_caught_misuse_still_ends_the_game(self):
        caught = "def forge(oracle):\n{before}    try:\n        {call}\n    except Exception:\n        pass\n    return {{'shares': {{'1': 0}}}}\n"
        for before, call, message in (
            ("", "oracle.shares(1)", ARGS_MESSAGE),
            ("", "oracle.shares(1, 2)", ARGS_MESSAGE),
            ("    oracle.shares()\n", "oracle.shares()", ONCE_MESSAGE),
        ):
            source = caught.format(before=before, call=call)
            game = ShiftGame("one-share", byte(1))
            with self.assertRaisesRegex(GameError, re.escape(message), msg=source):
                run_game.play(source, "one-share", game)
            with self.assertRaises(GameError):
                game.finish({"shares": {"1": 0}})

    def test_answers_travel_as_on_the_page(self):
        message = return_message([1, 2, 3])
        for answer, expected in (("{'x': 1}", message), ("[1]", message), ("{'shares': {'1': 0, '2': 0}}", message),
                                 ("{'shares': {'1': 0, '2': 0, '3': 1.5}}", message), ("{'shares': {'1': 0, '2': 0, '3': -1}}", message), ("None", "without returning anything")):
            with self.assertRaisesRegex(GameError, re.escape(expected), msg=answer):
                play(f"def forge(oracle):\n    oracle.shares()\n    return {answer}\n")

    def test_async_programs_must_await(self):
        awaited = "async def forge(oracle):\n    v = await oracle.shares()\n    return {'shares': dict(v['yours'])}\n"
        forgotten = "async def forge(oracle):\n    oracle.shares()\n    return {'shares': {'1': 0, '2': 0, '3': 0}}\n"
        self.assertFalse(play(awaited)[0])
        with self.assertRaisesRegex(GameError, "Await every oracle.shares call"):
            play(forgotten)

    def test_exit_is_an_error(self):
        with self.assertRaisesRegex(GameError, "exit"):
            play("def forge(oracle):\n    raise SystemExit(0)\n")
        with self.assertRaisesRegex(GameError, "ended its Python process"):
            play("import os\ndef forge(oracle):\n    os._exit(0)\n")

    def test_a_game_has_a_time_limit(self):
        self.assertEqual(run_game.TIME_LIMIT, 4.0)
        with self.assertRaisesRegex(GameError, "took longer than 0.5 seconds"):
            run_game.play("import time\ndef forge(oracle):\n    time.sleep(3)\n    return {}\n", "one-share", ShiftGame("one-share", byte(1)), time_limit=0.5)

    def test_run_game_command(self):
        def command(*arguments):
            return subprocess.run([sys.executable, "run_game.py", *arguments], cwd=ROOT, capture_output=True, text=True, timeout=120)

        done = command("solutions/worked.py", "--exercise", "three-shares", "--trials", "5")
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn("three-shares: 5/5 secrets shifted", done.stdout)
        with tempfile.TemporaryDirectory() as folder:
            cheat = Path(folder) / "cheat.py"
            cheat.write_text("def forge(oracle) -> dict:\n    return oracle.secret\n", encoding="utf-8")
            refused = command(str(cheat), "--exercise", "wider-code", "--trials", "5")
        self.assertEqual(refused.returncode, 1)
        self.assertIn("game 1: error: The oracle has no method 'secret'", refused.stdout)
        self.assertIn("gives no success rate", refused.stdout)
        out = io.StringIO()
        with redirect_stdout(out):
            self.assertEqual(run_game.main([str(ROOT / "starters" / "shift.py"), "--trials", "3"]), 0)
        self.assertEqual(len([line for line in out.getvalue().splitlines() if line.startswith("game ")]), 3)


if __name__ == "__main__":
    unittest.main()
