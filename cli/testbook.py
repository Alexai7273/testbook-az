#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
testbook.py — Testbook account A-to-Z · COMPLETE edition
=========================================================
Zero dependencies — sirf Python 3.8+ standard library.
pip install ki KUCH bhi zarurat nahi (dekh: requirements.txt).

MUST-REQUIRED (sirf itna):
  • Python 3.8+  (check: python3 --version)
  • Internet connection
  • Aapka Testbook JWT token

═══════════════════════════════════════════════
 QUICK START
═══════════════════════════════════════════════
  python3 testbook.py                # menu (interactive) — aasan tareeka
  python3 testbook.py login          # token paste karke save karo (ek baar)
  python3 testbook.py all            # sab kuch A-to-Z
  python3 testbook.py token          # token info + expiry (offline)

  python3 testbook.py profile        # poora profile
  python3 testbook.py targets        # mere targets
  python3 testbook.py targets --grep bihar    # filter
  python3 testbook.py tests          # registered tests
  python3 testbook.py schedule       # class schedule
  python3 testbook.py doubts         # meri doubts
  python3 testbook.py goals          # goals catalog
  python3 testbook.py dashboard      # dashboard info
  python3 testbook.py stats          # global stats

  # Export
  python3 testbook.py all --save data.json      # JSON file
  python3 testbook.py targets --csv t.csv       # CSV file
  python3 testbook.py profile --json            # raw JSON terminal me

TOKEN (priority):
  1. --token FLAG
  2. TESTBOOK_TOKEN environment variable
  3. login se save hua file  (~/.testbook_token)
  4. token.txt / testbook/token.txt / ../testbook/token.txt
"""

import argparse
import base64
import concurrent.futures
import csv
import getpass
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

VERSION = "2.0-complete"
API_BASE = "https://api.testbook.com/api/"
LOGIN_FILE = Path.home() / ".testbook_token"

BASE_HEADERS = {
    "X-Tb-Client": "web,1.4",
    "Accept": "application/json",
    "Origin": "https://testbook.com",
    "Referer": "https://testbook.com/",
    "User-Agent": "Mozilla/5.0",
}

# command -> (path, extra query params, csv ke liye list-key)
ENDPOINTS = {
    "profile":   ("v1/students/me", None, None),
    "targets":   ("v1/students/targets", None, "targets"),
    "tests":     ("v1/tests/registered", None, "registeredTests"),
    "schedule":  ("v1/students/me/class-schedule", None, "classes"),
    "doubts":    ("v1/doubt/me", None, "doubts"),
    "goals":     ("v1/goals", None, "goals"),
    "dashboard": ("v1/dashboard-info", {"type": "home"}, None),
    "stats":     ("v1/stats/summary", None, None),
}

COMMANDS = list(ENDPOINTS.keys()) + ["all", "token", "login", "menu"]

# ---------------- colors ----------------
_use_color = sys.stdout.isatty() and not os.environ.get("NO_COLOR")


def _c(code, s):
    return f"\033[{code}m{s}\033[0m" if _use_color else str(s)


def bold(s):   return _c("1", s)
def dim(s):    return _c("2", s)
def cyan(s):   return _c("36", s)
def green(s):  return _c("32", s)
def yellow(s): return _c("33", s)
def red(s):    return _c("31", s)


def die(msg):
    sys.exit(red("❌ " + msg))


# ---------------- token ----------------
def find_token(args=None):
    if args is not None and getattr(args, "token", None):
        return args.token.strip()
    env = os.environ.get("TESTBOOK_TOKEN")
    if env and env.strip():
        return env.strip()
    if LOGIN_FILE.exists():
        t = LOGIN_FILE.read_text().strip()
        if t:
            return t
    for p in [
        Path("token.txt"),
        Path("testbook/token.txt"),
        Path("../testbook/token.txt"),
        Path.home() / "testbook" / "token.txt",
    ]:
        if p.exists():
            t = p.read_text().strip()
            if t:
                return t
    die("Token nahi mila. Tarika:\n"
        "   python3 testbook.py login     ← asaan (paste & save)\n"
        "   ya  --token FLAG  /  TESTBOOK_TOKEN env  /  token.txt")


def b64url_decode(s):
    s += "=" * (-len(s) % 4)
    return base64.urlsafe_b64decode(s)


def decode_jwt(token):
    parts = token.split(".")
    if len(parts) != 3:
        return None
    try:
        header = json.loads(b64url_decode(parts[0]))
        payload = json.loads(b64url_decode(parts[1]))
        return header, payload
    except Exception:
        return None


def ist(dt_str):
    try:
        from zoneinfo import ZoneInfo
        dt = datetime.fromisoformat(dt_str.replace("Z", "+00:00"))
        return dt.astimezone(ZoneInfo("Asia/Kolkata")).strftime("%d %b %Y, %I:%M %p IST")
    except Exception:
        return dt_str


def token_left(token):
    d = decode_jwt(token)
    if not d:
        return None
    exp = d[1].get("exp")
    if not exp:
        return None
    exp_dt = datetime.fromisoformat(exp.replace("Z", "+00:00"))
    return exp_dt - datetime.now(timezone.utc)


# ---------------- API ----------------
def api_get(path, token, params=None):
    url = API_BASE + path
    if params:
        url += "?" + urllib.parse.urlencode(params)
    headers = dict(BASE_HEADERS)
    headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "replace")[:300]
        msg = f"HTTP {e.code} from {path}"
        try:
            j = json.loads(body)
            extra = j.get("message") or j.get("error")
            if extra:
                msg += " — " + str(extra)
        except Exception:
            pass
        if e.code in (401, 403):
            msg += "\n   → Token invalid/expired ho sakta hai. Naya token: python3 testbook.py login"
        die(msg)
    except Exception as e:
        die(f"Network error ({path}): {e}")


def fetch_all(token):
    """Saare endpoints parallel me."""
    out = {}
    jobs = {n: (p, q) for n, (p, q, _) in ENDPOINTS.items()}
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        futs = {ex.submit(api_get, p, token, q): n for n, (p, q) in jobs.items()}
        for f in concurrent.futures.as_completed(futs):
            out[futs[f]] = f.result()
    return out


# ---------------- pretty printers ----------------
def section(title):
    print()
    print(cyan("━" * 56))
    print(bold(f"  {title}"))
    print(cyan("━" * 56))


def kv(k, v):
    if v is None or v == "" or v == []:
        v = "—"
    print(f"  {dim(k + ':'):24} {v}")


def grep_filter(items, needle, fields):
    if not needle:
        return items
    n = needle.lower()
    out = []
    for it in items:
        blob = " ".join(str(it.get(f, "")) for f in fields).lower()
        if n in blob:
            out.append(it)
    return out


def print_token(token):
    section("🔑 TOKEN INFO")
    d = decode_jwt(token)
    if not d:
        print(red("  JWT decode nahi hua — token format check karo."))
        return
    header, p = d
    kv("Algorithm", header.get("alg"))
    kv("Name", p.get("name"))
    kv("Email", p.get("email"))
    kv("User ID (sub)", p.get("sub"))
    kv("Role", p.get("roles"))
    kv("Paid user", p.get("isPaidUser"))
    kv("Issued (IST)", ist(p.get("iat", "")) if p.get("iat") else "—")
    kv("Expires (IST)", ist(p.get("exp", "")) if p.get("exp") else "—")
    left = token_left(token)
    if left is None:
        print(yellow("\n  ⚠️ Expiry pata nahi chala."))
    elif left.total_seconds() > 0:
        h = int(left.total_seconds() // 3600) % 24
        m = int((left.seconds % 3600) // 60)
        print(green(f"\n  ✅ VALID — {left.days} din {h} ghante {m} min baaki"))
    else:
        print(red("\n  ❌ EXPIRED — naya token lo:  python3 testbook.py login"))


def print_profile(d):
    section("👤 PROFILE (A-to-Z)")
    p = d.get("data") or {}
    loc = p.get("location") or {}
    kv("Naam", p.get("name"))
    kv("Email", p.get("email"))
    kv("Username", p.get("username"))
    kv("Mobile", p.get("mobile"))
    kv("DOB", (p.get("dob") or "")[:10])
    course = p.get("currentCourse") or {}
    kv("Current course", course.get("name"))
    kv("Location", ", ".join(x for x in [loc.get("taluk"), loc.get("districtName"), loc.get("stateName")] if x))
    kv("Pincode", loc.get("pincode"))
    kv("User ID", p.get("_id"))
    conf = p.get("confirm") or {}
    kv("Email verified", "✓" if (conf.get("email") or {}).get("status") == 1 else "✗")
    kv("Mobile verified", "✓" if (conf.get("mobile") or {}).get("status") == 1 else "✗")
    kv("Active targets", len(p.get("activeTargetIds") or []))


def print_targets(d, grep=None):
    section("🎯 TARGETS" + (f"  (filter: {grep})" if grep else ""))
    targets = ((d.get("data") or {}).get("targets")) or []
    targets = grep_filter(targets, grep, ["title", "courseName"])
    if not targets:
        print(dim("  Koi target nahi mila."))
        return
    print(green(f"  Total: {len(targets)}\n"))
    for t in targets[:30]:
        print(f"  • {bold(t.get('title', '?'))}  {dim('(' + (t.get('courseName') or '') + ')')}")
    if len(targets) > 30:
        print(dim(f"  … aur {len(targets) - 30} (dekhne ke liye --json / --csv)"))


def print_tests(d, grep=None):
    section("📝 REGISTERED TESTS" + (f"  (filter: {grep})" if grep else ""))
    data = d.get("data") or {}
    rt = data.get("registeredTests") or []
    rq = data.get("registeredQuizzes") or []
    rt = grep_filter(rt, grep, ["title", "name"])
    kv("Tests", len(rt))
    kv("Quizzes", len(rq))
    for t in rt[:15]:
        print(f"  • {t.get('title') or t.get('name') or t}")


def print_schedule(d):
    section("📅 CLASS SCHEDULE")
    classes = ((d.get("data") or {}).get("classes")) or []
    if not classes:
        print(dim("  Abhi koi scheduled class nahi."))
        return
    for c in classes[:15]:
        print(f"  • {c.get('title') or c.get('name') or 'Class'}  {dim(str(c.get('date') or c.get('time') or ''))}")


def print_doubts(d, grep=None):
    section("❓ DOUBTS" + (f"  (filter: {grep})" if grep else ""))
    doubts = ((d.get("data") or {}).get("doubts")) or []
    doubts = grep_filter(doubts, grep, ["title", "question"])
    kv("Total doubts", len(doubts))
    for x in doubts[:10]:
        print(f"  • {x.get('title') or x.get('question') or x}")


def print_goals(d, grep=None):
    section("🚩 GOALS CATALOG" + (f"  (filter: {grep})" if grep else ""))
    data = d.get("data") or {}
    goals = data.get("goals") or []
    if grep:
        goals = grep_filter(goals, grep, ["title"]) or [
            g for g in goals
            if grep.lower() in str((g.get("properties") or {}).get("title", "")).lower()
        ]
    kv("Total goals", data.get("count", len(goals)))
    print()
    for g in goals[:15]:
        props = g.get("properties") or {}
        print(f"  • {bold(props.get('title') or '?')}  {dim('[' + str(g.get('stage')) + ']')}")
    if not grep and (data.get("count") or 0) > 15:
        print(dim(f"  … aur {data['count'] - 15} goals (--grep se filter, --json se sab)"))


def print_dashboard(d):
    section("📊 DASHBOARD INFO")
    print("  " + json.dumps(d.get("data"), indent=2, ensure_ascii=False)[:1500])


def print_stats(d):
    section("🌍 GLOBAL STATS (Testbook)")
    data = d.get("data") or {}
    kv("Students", f"{data.get('students', 0):,}")
    kv("Responses", f"{data.get('responses', 0):,}")
    kv("Tests", f"{data.get('tests', 0):,}")


PRINTERS = {
    "profile": lambda d, g=None: print_profile(d),
    "targets": print_targets,
    "tests": print_tests,
    "schedule": lambda d, g=None: print_schedule(d),
    "doubts": print_doubts,
    "goals": print_goals,
    "dashboard": lambda d, g=None: print_dashboard(d),
    "stats": lambda d, g=None: print_stats(d),
}


def print_all(token, grep=None):
    section("🚀 TESTBOOK A-TO-Z — SAB KUCH")
    results = fetch_all(token)
    for name in ["profile", "targets", "tests", "schedule", "doubts", "goals", "dashboard", "stats"]:
        r = results.get(name)
        if r is None:
            continue
        if not r.get("success", True) and "error" in r:
            section(f"{name.upper()}  ❌")
            print(red("  " + str(r.get("error"))))
            continue
        PRINTERS[name](r, grep)
    print()
    print(green("  ✅ Done — ye aapke Testbook account ka poora data hai!"))
    print(dim("  Raw JSON: --json   ·   File: --save data.json   ·   CSV: --csv (alag command ke saath)"))


# ---------------- exports ----------------
def extract_rows(cmd, payload):
    """CSV ke liye list-of-dicts nikaalo."""
    if cmd == "profile":
        return [payload.get("data") or {}]
    list_key = ENDPOINTS[cmd][2]
    data = payload.get("data") or {}
    if list_key and isinstance(data.get(list_key), list):
        return data[list_key]
    if isinstance(data, list):
        return data
    # goals: properties.title flatten
    return [data] if isinstance(data, dict) else []


def flatten(row):
    out = {}
    for k, v in (row or {}).items():
        if isinstance(v, (dict, list)):
            out[k] = json.dumps(v, ensure_ascii=False)
        else:
            out[k] = v
    return out


def save_csv(cmd, payload, path):
    rows = [flatten(r) for r in extract_rows(cmd, payload)]
    if not rows:
        print(yellow(f"⚠️ CSV ke liye kuch nahi mila ({cmd})."))
        return
    cols = []
    for r in rows:
        for k in r:
            if k not in cols:
                cols.append(k)
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)
    print(green(f"💾 CSV saved → {path}  ({len(rows)} rows)"))


# ---------------- login ----------------
def cmd_login(args):
    section("🔑 LOGIN — apna token paste karein")
    print(dim("  (Testbook me login → DevTools F12 → Application → localStorage → user_tb_token)"))
    if not sys.stdin.isatty():
        tok = sys.stdin.read().strip()
    else:
        print()
        tok = getpass.getpass("  Token: ").strip()
    if not tok:
        die("Token khaali tha.")
    d = decode_jwt(tok)
    if not d:
        die("Ye JWT nahi lag raha — poora token chahiye (teen parts, do dot ke saath).")
    p = d[1]
    LOGIN_FILE.write_text(tok)
    try:
        LOGIN_FILE.chmod(0o600)
    except Exception:
        pass
    left = token_left(tok)
    print()
    print(green(f"  ✅ Saved → {LOGIN_FILE}"))
    kv("Name", p.get("name"))
    kv("Email", p.get("email"))
    kv("Expires", ist(p.get("exp", "")) if p.get("exp") else "—")
    if left and left.total_seconds() > 0:
        print(green(f"  ⏳ Valid: {left.days} din {int(left.total_seconds() // 3600) % 24} ghante"))
    elif left:
        print(red("  ⚠️ Ye token EXPIRED hai — naya paste karein!"))
    print()
    print(dim("  Ab bas:  python3 testbook.py all"))


# ---------------- menu ----------------
MENU = [
    ("1", "Profile", "profile"),
    ("2", "Targets", "targets"),
    ("3", "Registered Tests", "tests"),
    ("4", "Class Schedule", "schedule"),
    ("5", "Doubts", "doubts"),
    ("6", "Goals Catalog", "goals"),
    ("7", "Dashboard Info", "dashboard"),
    ("8", "Global Stats", "stats"),
    ("9", "Sab kuch (A-to-Z)", "all"),
    ("t", "Token info + expiry", "token"),
]


def cmd_menu(args):
    token = None
    try:
        token = find_token(args)
    except SystemExit:
        print(yellow("\n  ⚠️ Token nahi mila — pehle login karein.\n"))
    while True:
        section("📋 MENU — kya dekhna hai?")
        for key, label, _ in MENU:
            print(f"   {bold(key)}) {label}")
        print(f"   {dim('l')} ) Naya token login karein")
        print(f"   {dim('0')} ) Bahar (exit)")
        try:
            choice = input(bold("\n  Choice: ")).strip().lower()
        except (EOFError, KeyboardInterrupt):
            print()
            return
        if choice in ("0", "q", "exit"):
            print(green("  👋 Bye!"))
            return
        if choice == "l":
            cmd_login(args)
            token = find_token(args)
            continue
        match = next((m for m in MENU if m[0] == choice), None)
        if not match:
            print(red("  Galat choice — 1-9, t, l ya 0."))
            continue
        if token is None:
            token = find_token(args)
        _, _, target = match
        run_command(target, args, token)
        input(dim("\n  (Enter dabayein wapas aane ke liye…)"))


# ---------------- run ----------------
def run_command(cmd, args, token):
    if cmd == "token":
        print_token(token)
        return
    if cmd == "all":
        if args.json:
            print(json.dumps(fetch_all(token), indent=2, ensure_ascii=False))
            return
        if args.save:
            out = fetch_all(token)
            Path(args.save).write_text(json.dumps(out, indent=2, ensure_ascii=False))
            print(green(f"💾 Saved → {args.save}"))
            if not args.json:
                print(dim("  (Preview ke liye --json ya bina flag ke run karein)"))
            return
        print_all(token, args.grep)
        return

    path, params, _ = ENDPOINTS[cmd]
    payload = api_get(path, token, params)

    if args.save:
        Path(args.save).write_text(json.dumps(payload, indent=2, ensure_ascii=False))
        print(green(f"💾 Saved → {args.save}"))
    if args.csv:
        save_csv(cmd, payload, args.csv)
    if args.json:
        print(json.dumps(payload, indent=2, ensure_ascii=False))
    elif not (args.save or args.csv):
        PRINTERS[cmd](payload, args.grep)
    elif args.save or args.csv:
        # kam se kam ek print ho
        if not args.json:
            PRINTERS[cmd](payload, args.grep)


def main():
    global _use_color
    ap = argparse.ArgumentParser(
        prog="testbook.py",
        description=f"Testbook account A-to-Z CLI — COMPLETE v{VERSION} (zero dependencies)",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="Examples:\n"
               "  python3 testbook.py                # interactive menu\n"
               "  python3 testbook.py login          # token paste & save\n"
               "  python3 testbook.py all            # sab kuch\n"
               "  python3 testbook.py targets --grep bihar --csv t.csv\n",
    )
    ap.add_argument("command", nargs="?", default="menu", choices=COMMANDS,
                    help="command (default: menu = interactive)")
    ap.add_argument("--token", help="JWT token (warna env/login file/token.txt)")
    ap.add_argument("--json", action="store_true", help="raw JSON output")
    ap.add_argument("--save", metavar="FILE", help="JSON file me save")
    ap.add_argument("--csv", metavar="FILE", help="CSV file me save (targets/tests/…)")
    ap.add_argument("--grep", metavar="WORD", help="title me WORD filter")
    ap.add_argument("--no-color", action="store_true", help="colors off")
    ap.add_argument("--version", action="version", version=f"testbook {VERSION}")
    args = ap.parse_args()

    if args.no_color:
        _use_color = False

    if args.command == "login":
        cmd_login(args)
        return
    if args.command == "menu":
        cmd_menu(args)
        return

    token = find_token(args)
    run_command(args.command, args, token)


if __name__ == "__main__":
    main()
