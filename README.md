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
├── requirements.txt     ← Python must requirements (zero pip deps)
├── testbook.py          ← 🐍 Python CLI (sab kuch)
├── package.json         ← ⚡ Vercel project config
├── local-test.js        ← Node local test (deploy se pehle)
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
1. [github.com/new](https://github.com/new) → repo ka naam (e.g. `testbook-az`) → **Create**
2. Is zip ko unzip karo → saare files repo folder me daalo
3. GitHub ke **"uploading an existing file"** page pe files drag-drop karke
   **Commit changes** dabao

> Ya git se (terminal me):
> ```bash
> cd testbook-az
> git init
> git add .
> git commit -m "Testbook A-Z dashboard"
> git remote add origin https://github.com/<aapka-username>/testbook-az.git
> git push -u origin main
> ```

### Step 2 — Vercel se connect karo
1. [vercel.com](https://vercel.com) → login → **Add New… → Project**
2. **Import Git Repository** → apna repo select karo → **Import**
3. Settings aise chhodo (auto-detect):
   - Framework Preset: **Other**
   - Build Command: *(khaali)*
   - Output Directory: **public** (agar puche)
4. **Deploy** 🚀 — 1 minute me live URL mil jayega
   (e.g. `testbook-az.vercel.com`)

### Step 3 — Bas! ✅
- URL kholo → upar **token paste box** → **Save & Load** → data
- **Har push = auto re-deploy** (GitHub pe kuch bhi badlo, Vercel apne aap update)

### (Optional) Environment Variables
Project → **Settings → Environment Variables**:
| Key | Kab chahiye |
|---|---|
| `TESTBOOK_TOKEN` | Owner ka apna token (bina paste ke dashboard chale) |
| `API_KEY` | Site-wide lock — toh har request me `?key=` lagega |

> Public tool hai toh dono **chhod do** — users apna token khud paste karte hain.

**Troubleshooting:** static page 404 aaye → Settings → General → Framework = **Other**,
Output Directory = **public** → Redeploy.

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

**Must requirements** (`requirements.txt`): sirf **Python 3.8+** — pip install kuch nahi!

```bash
python3 testbook.py              # 📋 interactive menu (default)
python3 testbook.py login        # 🔑 token paste & save (ek baar)
python3 testbook.py all          # 🚀 sab kuch A-to-Z
python3 testbook.py token        # token info + expiry
python3 testbook.py targets --grep bihar --csv t.csv
python3 testbook.py all --save data.json
```

Local test (Node, deploy se pehle):
```bash
TESTBOOK_TOKEN="apna-token" node local-test.js
```

---

## 🔒 Security (zaroor padho)

1. **Token = password.** Repo me, code me, git history me **kabhi mat** daalo.
   `.gitignore` pehle se `token.txt` / `.env` block karta hai.
2. Token sirf: user ke **browser (localStorage)** → **serverless function** → **Testbook**.
   Na DB me, na env me (agar aap khud na dalo), na logs me.
3. Agar `TESTBOOK_TOKEN`/`API_KEY` lagao toh repo **private** rakho.
4. Token leak ho jaye → Testbook me **logout all sessions** + naya token.
5. Token ~3 din me expire hota hai → user naya paste karega (dashboard bata bhi deta hai).

---

## 🔁 Token kaise milega (user ke liye)

1. testbook.com me login → **F12** (DevTools) → **Application** → **Local Storage**
2. `user_tb_token` (ya koi `eyJ…` value) → copy
3. Dashboard ke box me paste → **Save & Load**

(Python CLI wale ke liye: `python3 testbook.py login`)

---

## 📌 Endpoints (API)

`GET /api/health` · `/api/all` ⭐ · `/api/profile` · `/api/targets` · `/api/tests` ·
`/api/schedule` · `/api/doubts` · `/api/goals` · `/api/dashboard?type=home`

Header (multi-user): `x-tb-token: <user ka JWT>`
Auth: `Authorization: Bearer` + `X-Tb-Client: web,1.4` → `https://api.testbook.com/api/`
