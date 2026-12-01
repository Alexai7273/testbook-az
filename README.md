# 📘 Testbook A→Z — Multi-User Dashboard + Python CLI

Apne **Testbook account ka poora data** (profile, targets, tests, doubts, schedule, subscription) —
ek **web dashboard** (Vercel) + ek **Python CLI**. Multi-user: har user **apna token** paste
karke **sirf apna** data dekhta hai. Token kahin store nahi hota.

---

## 📁 Structure

```
testbook-az/
├── README.md            ← ye guide
├── .gitignore           ← secrets/data ko commit hone se bachata hai
├── vercel.json          ← ⚡ framework detection OFF (Flask error fix)
├── package.json         ← ⚡ Vercel project config
├── local-test.js        ← Node local test (deploy se pehle)
├── cli/                 ← 🐍 Python CLI (root par nahi — Vercel ko confuse na kare)
│   ├── testbook.py      ←   sab kuch (menu, login, all, export)
│   └── requirements.txt ←   must requirements (zero pip deps)
├── api/                 ← ⚡ Vercel serverless functions
│   ├── _lib/tb.js       ←   auth + Testbook API helper
│   ├── all.js           ←   sab kuch ek saath (dashboard yahi use karta hai)
│   ├── profile.js  targets.js  tests.js  schedule.js
│   ├── doubts.js   goals.js   dashboard.js  health.js
└── public/
    └── index.html       ← 🎨 Dashboard UI (token paste box ke saath)
```

---

## ⚡ Method 1: GitHub → Vercel Connect (recommended)

### Step 1 — GitHub pe repo banao
1. [github.com/new](https://github.com/new) → repo ka naam → **Create**
2. Saare files repo folder me daalo → **Commit changes**

### Step 2 — Vercel se connect karo
1. [vercel.com](https://vercel.com) → **Add New… → Project**
2. **Import Git Repository** → repo select → **Import**
3. Settings aise chhodo (auto-detect) → **Deploy** 🚀

### Step 3 — Bas! ✅
- URL kholo → **token paste box** → **Save & Load** → data
- **Har push = auto re-deploy**

### (Optional) Environment Variables
Project → **Settings → Environment Variables**:
| Key | Kab chahiye |
|---|---|
| `TESTBOOK_TOKEN` | Owner ka apna token (bina paste ke dashboard chale) |
| `API_KEY` | Site-wide lock — toh har request me `?key=` lagega |

> Public tool hai toh dono **chhod do** — users apna token khud paste karte hain.

---

## 🖥️ Method 2: CLI se deploy (bina GitHub)

```bash
npm i -g vercel
vercel login
cd testbook-az
vercel            # link project
vercel --prod     # live 🚀
```

---

## 🐍 Python CLI (sab kuch ek file)

**Must requirements** (`cli/requirements.txt`): sirf **Python 3.8+** — pip install kuch nahi!

```bash
python3 cli/testbook.py              # 📋 interactive menu (default)
python3 cli/testbook.py login        # 🔑 token paste & save (ek baar)
python3 cli/testbook.py all          # 🚀 sab kuch A-to-Z
python3 cli/testbook.py token        # token info + expiry
python3 cli/testbook.py targets --grep bihar --csv t.csv
python3 cli/testbook.py all --save data.json
```

Local test (Node, deploy se pehle):
```bash
TESTBOOK_TOKEN="apna-token" node local-test.js
```

---

## 🔧 Troubleshooting

| Error / Problem | Fix |
|---|---|
| `FLASK_ENTRYPOINT_NOT_FOUND` | Python files ab `cli/` me hain + `vercel.json` me `"framework": null` hai. **Redeploy** karo (ya GitHub pe push karo — auto deploy). |
| Refresh token paste kiya (`aud: refresh`) | Auto-convert ✅ + **rotation**: naya refresh token server `x-tb-new-refresh` header se bhejta hai — dashboard localStorage me khud save kar leta hai |
| Static page 404 | Settings → General → Framework = **Other**, Output Directory = **public** → Redeploy |
| `TESTBOOK_TOKEN` env error (local-test) | `TESTBOOK_TOKEN="..." node local-test.js` ya root par `token.txt` rakho |
| Dashboard me "Token chahiye" | Upar box me apna JWT paste → Save & Load |

---

## 🔒 Security (zaroor padho)

1. **Token = password.** Repo me, code me, git history me **kabhi mat** daalo.
   `.gitignore` pehle se `token.txt` / `.env` block karta hai.
2. Token sirf: user ke **browser (localStorage)** → **serverless function** → **Testbook**.
3. Agar `TESTBOOK_TOKEN`/`API_KEY` lagao toh repo **private** rakho.
4. Token leak ho jaye → Testbook me **logout all sessions** + naya token.
5. Token ~3 din me expire hota hai → user naya paste karega (dashboard bata deta hai).

---

## 🔁 Token kaise milega (user ke liye)

1. testbook.com me login → **F12** (DevTools) → **Application** → **Local Storage**
2. `user_tb_token` (ya koi `eyJ…` value) → copy
3. Dashboard ke box me paste → **Save & Load**

(Python CLI wale ke liye: `python3 cli/testbook.py login`)

---

## 📌 Endpoints (API)

`GET /api/health` · `/api/all` ⭐ · `/api/content` ⭐ (naya!) · `/api/profile` ·
`/api/targets` · `/api/tests` · `/api/schedule` · `/api/doubts` · `/api/goals` ·
`/api/dashboard?type=home`

**`/api/content`** — test series, live classes, study groups, faculty, subscription plans,
notifications, pass expiry… goalId apne aap profile se (`currentGoal`). Optional:
`?goalId=xxx` se specific goal.

Header (multi-user): `x-tb-token: <user ka JWT>`
Auth: `Authorization: Bearer` + `X-Tb-Client: web,1.4` → `https://api.testbook.com/api/`
