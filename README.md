#  FinanceFlow

### Take control of your money. Build better financial habits.

FinanceFlow is a personal finance dashboard that helps users manage their money in one place. Track income and expenses, monitor budgets, manage upcoming bills, build savings goals, and understand spending patterns with optional AI-powered insights.

<p align="center">
  <img width="1897" height="871" alt="image" src="https://github.com/user-attachments/assets/4b428d4e-52d4-44b3-b9a7-03ecdf6e5a3d" />

   
</p>

<p align="center">
  <a href="https://financeflow-dun-one.vercel.app/homepage.html"><strong>🌐 Explore Live Demo</strong></a>
  &nbsp; • &nbsp;
  <a href="https://github.com/Janhavi-Pandey/FinanceFlow"><strong>💻 View Source Code</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5" />
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white" alt="CSS3" />
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel" />
</p>

---

## ✨ What Can You Do with FinanceFlow?

| Feature | What it offers |
|---|---|
| 💰 **Transaction Management** | Record, organize, and filter income and expenses. |
| 📊 **Financial Overview** | View monthly income, expenses, savings contributions, and available balance. |
| 🎯 **Budget Tracking** | Set category-wise budgets and monitor your spending. |
| 📅 **Bill Management** | Track upcoming and overdue bills and mark them as paid. |
| 🏦 **Savings Goals** | Create savings goals and track contributions over time. |
| 🤖 **AI Financial Insights** | Generate Gemini-powered analysis of saved transactions. |

> **Please note:** FinanceFlow tracks bill payment status. It does not connect to bank accounts, transfer money, or make payments on your behalf.

## 🧭 How It Works

FinanceFlow connects the frontend, database, authentication service, and AI backend to provide a unified personal finance experience.

```mermaid
flowchart TD
    A([User]) --> B[FinanceFlow Frontend]

    B --> C[Supabase Authentication]
    B --> D[(Supabase PostgreSQL)]
    B --> E[Express Backend]

    E -->|Transaction Analysis| F[Google Gemini API]
    F --> E
    E -->|Analysis Results| B

    C --> B
    D --> B
```

## 🖥️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | HTML, CSS, JavaScript, Vite |
| Backend | Node.js, Express |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| AI Integration | Google Gemini API |
| Testing | Node.js built-in test runner |
| Deployment | Vercel |

## 🏗️ Project Structure

```text
FinanceFlow/
│
├── assets/
│   └── screenshots/          # README application screenshots
│
├── src/
│   ├── assets/
│   │   ├── scripts/           # Frontend JavaScript
│   │   └── styles/            # CSS stylesheets
│   └── *.html                 # Application pages
│
├── supabase/
│   └── migrations/            # Database migrations
│
├── tests/                     # Automated tests
│
├── server.js                  # Express backend
├── vite.config.js              # Vite configuration
├── package.json
├── .env.example
└── README.md
```

## 🚀 Getting Started

Follow these steps to run FinanceFlow locally.

### Prerequisites

- Node.js 20.19+ or 22.12+
- npm
- A Supabase project
- A Gemini API key (optional, required for AI analysis)

### 1. Clone the Repository

```bash
git clone https://github.com/Janhavi-Pandey/FinanceFlow.git
cd FinanceFlow
```

### 2. Set Up the Database

Create a Supabase project and run the following SQL migrations in order using the Supabase SQL Editor:

1. `supabase/migrations/20261210000000_initial_schema.sql`
2. `supabase/migrations/20261210000001_goal_contributions.sql`
3. `supabase/migrations/20261211000000_validate_goal_savings.sql`

If the first two migrations are already installed, run only the validation migration.

Under **Supabase → Authentication → URL Configuration**, configure:

- **Site URL:** `http://localhost:5173/`
- **Redirect URL:** `http://localhost:5173/**`

### 3. Configure Environment Variables

Create a local `.env` file from the example:

```powershell
Copy-Item .env.example .env
```

Add your project credentials to `.env`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key

SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-publishable-or-anon-key

GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.6-flash
PORT=3000
```

Use the same Gemini model name configured for your deployment. The API key is optional if you do not need AI analysis.

**Security reminders:**

- Never commit `.env` to GitHub.
- Never expose a Supabase `service_role` or secret key in frontend code.
- Keep private API credentials on the server side.
- Use only the Supabase publishable/anon key in browser-exposed variables.

### 4. Install Dependencies

```bash
npm ci
```

### 5. Run the Application

Open two terminals from the project root.

**Terminal 1 — Backend**

```bash
npm start
```

**Terminal 2 — Frontend**

```bash
npm run dev
```

Open the URL shown by Vite, normally:

`http://localhost:5173/`

The Vite development server proxies `/api/*` requests to the local Express backend.

## 🧪 Testing

Run the automated test suite:

```bash
npm test
```

Build the production frontend:

```bash
npm run build
```

To serve the production build locally:

```bash
npm start
```

Then open:

`http://localhost:3000/`

## ☁️ Deployment

FinanceFlow is deployed using separate Vercel projects for the frontend and Express backend.

| Component | Deployment |
|---|---|
| 🌐 Frontend | [FinanceFlow Live Demo](https://financeflow-dun-one.vercel.app/homepage.html) |
| ⚙️ Backend | [FinanceFlow API](https://financeflow-api-omega.vercel.app/) |
| 🗄️ Database & Authentication | Supabase |

### Deployment Environment Variables

**Frontend Vercel project:**

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_API_BASE_URL`

**Backend Vercel project:**

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `GEMINI_API_KEY`
- `GEMINI_MODEL`
- `FRONTEND_URL`

Configure these variables in the corresponding Vercel project settings. Redeploy the relevant project after changing its environment variables.

For production, also configure the deployed frontend domain and the required password-reset redirect URL in Supabase Authentication settings.

## 🔐 Security & Data Handling

- Supabase handles user authentication and PostgreSQL storage.
- Backend API requests use Supabase access tokens for authentication.
- Private AI credentials are kept on the server side.
- Database Row Level Security (RLS) policies should be enabled and verified to ensure users can access only their own financial records.

Before production use, test data isolation with separate user accounts.

## 📌 Important Notes

- Older versions of FinanceFlow stored financial records in browser storage. This version does not automatically import or delete those records.
- Records that need to be retained require a reviewed migration into the appropriate authenticated Supabase account.
- New users may need to confirm their email address if email confirmation is enabled.
- FinanceFlow is a project for personal finance tracking and does not provide banking or payment services.

---

<p align="center">
  <strong>Built with 💙 to make personal finance management simpler.</strong>
</p>

<p align="center">
  <sub>FinanceFlow · Personal Finance Dashboard</sub>
</p>
