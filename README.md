# 🏙️ CivicLens AI
### AI-Powered Civic Issue Detection, Reporting & Management Platform

> **See the problem. Report the problem. Improve the city.**

CivicLens AI is an AI-powered civic technology platform that bridges the gap between citizens and civic authorities by simplifying the reporting, identification, prioritization, and management of public infrastructure issues.

Using AI-powered image analysis, structured complaint processing, duplicate detection, and priority scoring, CivicLens transforms visual reports of civic problems into actionable information for more efficient civic issue management.

Our mission is to encourage citizen participation and contribute to safer, cleaner, and smarter communities through technology.

---

## 🚀 Overview

In many cities, infrastructure issues such as potholes, damaged roads, garbage accumulation, drainage problems, and broken streetlights go unreported or take a long time to address.

CivicLens AI aims to simplify this process.

Citizens can report civic issues using images and relevant information. The platform uses AI to assist in identifying the issue, organizes complaint information, detects potentially duplicate reports, and supports prioritization for review and resolution.

### 🎯 Our Goal

- Make civic issue reporting easier and more accessible.
- Use AI to assist in identifying visible infrastructure problems.
- Organize complaints into structured, actionable records.
- Reduce duplicate reporting overhead.
- Support authorities in identifying and prioritizing reported issues.
- Encourage transparency and civic participation.

---

## ✨ Key Features

| Feature | Description |
|---|---|
| 🖼️ **AI Image Analysis** | Analyzes uploaded images using Google Gemini to identify visible civic issues. |
| 🚧 **Civic Issue Detection** | Supports identification of potholes, road damage, garbage, drainage issues, broken streetlights, and other infrastructure problems. |
| 📝 **Smart Complaint Processing** | Converts complaint submissions into structured records. |
| 🔄 **Duplicate Detection** | Identifies potentially related or duplicate complaints. |
| 🚨 **Priority Scoring** | Calculates complaint priority to support review and triage. |
| 🧠 **AI-Assisted Triage** | Extracts issue category, description, severity, confidence, and recommended action. |
| 📊 **Complaint Dashboard** | Supports complaint monitoring and administrative management. |
| ☁️ **Supabase Integration** | Cloud database and image storage integration. |
| 💾 **SQLite Support** | Local database support for development and compatible configurations. |
| 🔐 **Administrative Controls** | Protected administrative operations for complaint status updates. |
| ⚙️ **REST API** | Backend endpoints built using FastAPI. |

---

## 🧠 AI-Powered Analysis

CivicLens integrates **Google Gemini 3.5 Flash-Lite** using Google's `google-genai` SDK.

The AI module is designed to analyze submitted images and return structured information that can be used by the complaint processing pipeline.

### AI Analysis Output

| Field | Description |
|---|---|
| `issue_type` | Identified civic issue category |
| `description` | Description of the visible issue |
| `severity` | Estimated severity — Low, Medium, High, or Unknown |
| `confidence` | AI confidence score |
| `recommended_action` | Suggested action for further review |

### Supported Issue Categories

- Pothole
- Road Damage
- Garbage
- Garbage Accumulation
- Water Leakage
- Drainage Blockage
- Broken Streetlight
- Streetlight Failure
- Damaged Infrastructure
- Open Manhole
- Other

> AI-generated assessments are preliminary and intended to assist complaint reporting and triage. They are not substitutes for professional inspections or official decisions.

---

## 🔄 How It Works

```mermaid
flowchart TD
    A[Citizen submits complaint and image] --> B[FastAPI Backend]
    B --> C[Image Validation]
    C --> D[Gemini AI Image Analysis]
    D --> E[Structured Complaint Data]
    E --> F[Duplicate Detection]
    F --> G[Priority Scoring]
    G --> H[Database and Image Storage]
    H --> I[Dashboard and Complaint Management]
    I --> J[Administrative Review and Status Updates]
```

### Workflow

1. **Complaint Submission** — A citizen submits a civic issue along with an image and relevant information.
2. **Image Validation** — The backend validates the uploaded file's type, size, and content.
3. **AI Analysis** — Gemini analyzes the image and generates structured civic issue information.
4. **Complaint Structuring** — The analysis is processed into validated complaint data.
5. **Duplicate Detection** — The system checks for potentially similar complaints.
6. **Priority Scoring** — Complaint priority is calculated to assist in triage.
7. **Data Persistence** — Complaint information is stored using the configured database backend, and images are handled through the configured storage system.
8. **Complaint Management** — The dashboard and administrative APIs support complaint review and status management.

---

## 🛠️ Technology Stack

### Backend

| Technology | Purpose |
|---|---|
| Python | Core backend programming language |
| FastAPI | REST API framework |
| Pydantic | Data validation and structured schemas |
| Uvicorn | ASGI server |
| Google Gemini | AI-powered image analysis |
| `google-genai` | Gemini SDK |
| Python Multipart | File upload handling |

### Database & Storage

| Technology | Purpose |
|---|---|
| SQLite | Local database support |
| Supabase | Cloud database integration |
| Supabase Storage | Complaint image storage |
| PostgreSQL | Cloud database engine behind Supabase |
| SQL | Database schema, migrations, policies, and queries |

### Frontend & Deployment

| Technology | Purpose |
|---|---|
| React | Frontend user interface |
| Vite | Frontend development and build tooling |
| JavaScript / TypeScript | Frontend and serverless development |
| Netlify | Frontend deployment configuration |
| Supabase Edge Functions | Serverless functionality where configured |

---

## 🏗️ System Architecture

CivicLens uses a modular architecture to separate frontend interactions, backend processing, AI analysis, database operations, and complaint management.

```mermaid
flowchart TB
    U[Citizen / Admin] --> FE[React Frontend]
    FE --> API[FastAPI Backend]
    API --> AI[Gemini AI Analysis]
    API --> DD[Duplicate Detection]
    API --> PS[Priority Scoring]
    API --> DB[(Supabase / SQLite)]
    API --> ST[Supabase Storage]
    DB --> DASH[Complaint Dashboard]
    DASH --> ADMIN[Administrative Review]
```

### Architectural Components

- **Frontend Layer:** Citizen reporting and administrative interfaces.
- **API Layer:** Handles requests, validation, complaint processing, and responses.
- **AI Layer:** Image analysis and structured assessment.
- **Detection Layer:** Duplicate complaint identification.
- **Priority Layer:** Complaint priority calculation.
- **Persistence Layer:** Database records and image storage.
- **Management Layer:** Complaint retrieval, dashboard statistics, and status updates.

---

## 📂 Project Structure

```text
CivicLens/
│
├── backend/
│   ├── supabase/
│   │   └── functions/
│   │
│   ├── database/
│   ├── uploads/
│   │
│   ├── 0001_civiclens_schema.sql
│   ├── 0002_rls_and_storage.sql
│   ├── 0003_search_rpc.sql
│   │
│   ├── ai_analysis.py
│   ├── database.py
│   ├── duplicate_detection.py
│   ├── main.py
│   ├── priority.py
│   ├── schemas.py
│   ├── test_backend.py
│   ├── requirements.txt
│   ├── .env.example
│   └── README.md
│
├── database/
├── documentation/
├── frontend/
│
├── .gitignore
├── netlify.toml
└── README.md
```

> Runtime files such as virtual environments, local database files, uploaded images, caches, and private environment files are excluded from this simplified project structure.

---

## 🔌 API Endpoints

CivicLens provides a REST API through FastAPI.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | API welcome and availability response |
| `GET` | `/health` | Backend, storage, and AI configuration health |
| `POST` | `/analyze` | Analyze an uploaded civic issue image |
| `POST` | `/complaints` | Submit a civic complaint |
| `GET` | `/complaints` | Retrieve complaint records |
| `GET` | `/complaints/{id}` | Retrieve a specific complaint |
| `PATCH` | `/complaints/{id}` | Update complaint information/status with admin authentication |
| `GET` | `/dashboard/stats` | Retrieve dashboard statistics |
| `GET` | `/uploads/{filename}` | Retrieve local uploaded images in supported local configurations |

### API Documentation

When the backend is running, interactive API documentation is available at:

- **Swagger UI:** `http://localhost:8000/docs`
- **ReDoc:** `http://localhost:8000/redoc`
- **OpenAPI JSON:** `http://localhost:8000/openapi.json`

Use Swagger UI to explore endpoints, inspect request schemas, and test API calls.

---

## ⚙️ Installation & Setup

### Prerequisites

Ensure you have the following installed:

- Python 3.10 or newer
- Node.js and npm
- Git
- Google Gemini API key
- Supabase account and project (for cloud integration)

### 1. Clone the Repository

```bash
git clone https://github.com/tejassssv/CivicLens.git
cd CivicLens
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create a virtual environment:

**Windows PowerShell**

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**Linux / macOS**

```bash
python3 -m venv .venv
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

### 3. Environment Configuration

Create a `.env` file inside the `backend/` directory using `.env.example` as the template.

```env
APP_ENV=development

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite

SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
SUPABASE_STORAGE_BUCKET=complaint-images

ADMIN_API_KEY=your_secure_admin_key

FRONTEND_URL=http://localhost:5173
PUBLIC_API_URL=http://localhost:8000

# Optional
DATABASE_PATH=
```

Replace the placeholder values with your own credentials.

**Security requirements:**

- Never commit `.env` files.
- Never expose the Supabase service-role key in frontend code.
- Never expose the administrative API key publicly.
- Keep Gemini API credentials on the backend.
- Use private storage and appropriate database access policies.

### 4. Frontend Setup

Open a separate terminal from the repository root:

```bash
cd frontend
npm install
```

---

## ▶️ Running the Application

### Start the Backend

From the `backend` directory with your virtual environment activated:

```bash
uvicorn main:app --reload
```

The backend should be available at:

```text
http://localhost:8000
```

Verify the backend:

```text
http://localhost:8000/health
```

### Start the Frontend

From the `frontend` directory:

```bash
npm run dev
```

Open the local URL provided by Vite, usually:

```text
http://localhost:5173
```

> Ensure the frontend API configuration points to the running backend and that the backend environment variables are correctly configured.

---

## 🗄️ Database & Storage

CivicLens supports local database functionality and cloud-based persistence through Supabase.

### SQLite

SQLite is used to support local development and compatible local deployments.

- Local data persistence.
- Development and testing.
- Database operations through the backend database module.

### Supabase

Supabase provides cloud infrastructure for the application.

- PostgreSQL-based cloud database.
- Complaint record persistence.
- Image storage.
- Database migrations.
- Row Level Security (RLS).
- Storage access policies.
- Search-related database functionality.

### Storage

Complaint images are handled using the configured storage backend.

The cloud storage bucket is configured as:

```text
complaint-images
```

Image validation includes supported file types and upload size restrictions.

---

## 🧪 Testing & Validation

CivicLens includes automated backend tests covering API functionality, validation, complaint processing, AI integration logic, and database-related behavior.

### Run Backend Tests

From the repository root with the backend dependencies installed:

```bash
python -m unittest backend.test_backend -v
```

Alternatively, from the backend directory:

```bash
python -m unittest test_backend -v
```

### Test Coverage Areas

- API health and endpoint behavior.
- Complaint submission and retrieval.
- Complaint status updates and administrative authentication.
- Image upload validation.
- Invalid file types and malformed inputs.
- Duplicate complaint detection.
- Priority score calculation.
- AI analysis request structure and response validation.
- Error handling.
- Database and storage-related logic.

### Important Testing Note

Automated tests use mocked AI responses for relevant test cases. Passing these tests validates the tested backend logic but does not independently verify live Gemini model quality, real cloud credentials, production storage, or the complete deployed frontend workflow.

For final deployment validation, test the complete application using real configuration and actual image submissions.

---

## ☁️ Deployment

CivicLens includes configuration for deploying its frontend and backend separately.

### Frontend

The frontend is configured for Netlify deployment through:

```text
netlify.toml
```

Deployment requires configuring the frontend's production API URL and any necessary build settings.

### Backend

The FastAPI backend can be deployed to a compatible Python hosting platform supporting ASGI applications.

The production server should use a deployment-appropriate command, for example:

```bash
uvicorn main:app --host 0.0.0.0 --port $PORT
```

Configure all required environment variables securely in the hosting platform.

### Supabase

Configure the Supabase project with:

- Database schema and migrations.
- Required tables and indexes.
- Row Level Security policies.
- Storage bucket and access policies.
- Any required RPC or search functions.

### Production Checklist

- [ ] Backend deployed and reachable.
- [ ] Frontend deployed and reachable.
- [ ] Frontend connected to production API.
- [ ] Gemini API key configured securely.
- [ ] Gemini model configured correctly.
- [ ] Supabase database connection verified.
- [ ] Complaint images successfully uploaded.
- [ ] Complaint records successfully persisted.
- [ ] Admin authentication verified.
- [ ] CORS configured for deployed frontend origin.
- [ ] Error handling tested.
- [ ] No secrets exposed in repository or frontend bundles.

---

## 🔐 Security & Reliability

CivicLens incorporates backend validation and protected administrative operations to improve application reliability.

- Server-side image validation.
- File size restrictions.
- Supported image MIME validation.
- Input validation through structured schemas.
- Administrative authentication for protected complaint updates.
- Private storage configuration.
- Database security policies.
- Environment-based secret management.
- AI response validation.
- Error handling for unavailable external services.

AI-generated results and automated prioritization are assistive features. Final decisions concerning public infrastructure should be made by authorized personnel.

---

## 🔮 Future Scope

CivicLens can be extended with additional features to improve civic issue management and public engagement.

- 📍 GPS-based location accuracy and map visualization.
- 🗺️ Interactive civic issue heatmaps.
- 🔔 Real-time complaint status notifications.
- 🏛️ Municipal authority integrations.
- 📈 City-wide infrastructure analytics.
- 🧠 Improved multi-issue detection.
- 🔍 Advanced spatial and semantic duplicate detection.
- 👥 Citizen feedback and resolution verification.
- 📱 Mobile application support.
- 🌐 Multilingual complaint submission.
- 📊 Predictive maintenance and trend analysis.
- ♿ Accessibility improvements.

---

## 🌍 Vision

We believe technology can empower citizens to become active participants in improving their communities.

CivicLens AI combines artificial intelligence, structured reporting, and civic participation to make infrastructure problems easier to identify, report, organize, and address.

Our vision is to create a future where civic problems don't go unnoticed, citizen voices are easier to hear, and communities become safer and smarter through collaboration.

> **See the problem. Report the problem. Improve the city.**

---

## 👥 Team & Contributors

Developed as a civic-tech innovation project focused on AI-assisted public infrastructure reporting and complaint management.

We welcome ideas, feedback, and contributions that help make CivicLens more useful, reliable, and accessible.

---

## 📄 License

The project's licensing information will be added once a license has been finalized.

---

<p align="center">
  <b>CivicLens AI — Building smarter communities through AI and citizen participation. 🏙️</b>
</p>
