# Local Development Setup

This guide will help you run the QRT Closure Agent Platform on your local machine.

## Prerequisites

- Node.js 18+ (recommended: use Node.js 20)
- npm or yarn package manager
- Git

## Quick Start

1. **Clone and install dependencies:**
```bash
git clone <your-repo-url>
cd <project-directory>
npm install
```

2. **Environment Configuration:**
```bash
# Copy the example environment file
cp .env.example .env.local

# Edit .env.local with your preferred settings
# The default SQLite configuration should work out of the box
```

3. **Start the development server:**
```bash
npm run dev
```

4. **Access the application:**
- Open your browser to `http://localhost:5000`
- Login with: `test@company.com` / `secret123`

## Architecture (Simplified)

The project now uses a consolidated architecture with minimal files:

### Client Side (React + TypeScript)
- **Main App**: `client/src/App.tsx`
- **Authentication**: `client/src/auth.tsx` (consolidated auth system)
- **Pages**: `client/src/pages/` (dashboard, landing, etc.)
- **Components**: `client/src/components/` (UI components)

### Server Side (Node.js + Express)
- **Main Server**: `server/index.ts`
- **Routes**: `server/routes.ts` (all API endpoints)
- **Authentication**: `server/auth.ts` (consolidated auth system)
- **Database**: `server/storage.ts` + SQLite database

## Key Features

### Works WITHOUT API Keys:
- **Simple Session Authentication** (no JWT complexity)
- **SQLite Database** (no external database needed)
- **File Upload & Processing** (Excel, PDF support)
- **Document Classification** (basic filename-based classification)
- **Financial Data Management** (CRUD operations)
- **Dashboard & Statistics** (real-time document counts)
- **User Management** (session-based auth)

### Requires OpenAI API Key:
- **AI Document Analysis** (advanced content analysis)
- **AI Chat Features** (financial document Q&A)
- **Smart Journal Entry Generation** (AI-powered suggestions)

## Database

The application uses SQLite with automatic initialization:
- Database file: `data.db` (created automatically)
- Test user is created on first run
- No migration setup required

## Development Commands

```bash
# Start development server (frontend + backend)
npm run dev

# Build for production
npm run build

# Database operations (if needed)
npm run db:push    # Push schema changes
```

## Project Structure (Simplified)

```
├── client/src/
│   ├── auth.tsx           # All authentication logic
│   ├── App.tsx           # Main app component
│   ├── pages/            # Page components
│   └── components/       # UI components
├── server/
│   ├── index.ts          # Express server
│   ├── routes.ts         # All API routes
│   ├── auth.ts           # Authentication logic
│   └── storage.ts        # Database operations
├── shared/
│   └── schema.ts         # Shared types
└── data.db              # SQLite database
```

## Troubleshooting

### Port Issues
If port 5000 is busy:
```bash
# Kill process on port 5000
npx kill-port 5000

# Or change port in server/index.ts
const PORT = process.env.PORT || 3001;
```

### Database Issues
```bash
# Delete and recreate database
rm data.db
npm run dev  # Will recreate automatically
```

### Dependency Issues
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
```

## Default Login Credentials

- **Email**: `test@company.com`
- **Password**: `secret123`
- **Role**: Finance Executive

## File Upload Testing

Upload test files (Excel, PDF) to test the document processing pipeline:
- Bank statements
- Trial balance
- P&L statements
- Purchase/Sales registers

**Without API Keys**: Basic filename-based classification and file storage
**With OpenAI API**: Advanced content analysis and AI-powered insights

## AI Features (Optional)

If you want to test AI features, you'll need to add OpenAI API key to `.env.local`:
```bash
OPENAI_API_KEY=your_actual_openai_api_key_here
```

**Important**: The application runs perfectly without API keys. Only the AI chat and advanced document analysis features require them.