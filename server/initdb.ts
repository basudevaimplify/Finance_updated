import Database from "better-sqlite3";

// Create all tables for SQLite
async function initDatabase() {
  try {
    console.log('Initializing SQLite database...');
    
    const sqlite = new Database("./data.db");
    
    // Create tables manually using SQL
    const createTables = [
      `CREATE TABLE IF NOT EXISTS sessions (
        sid TEXT PRIMARY KEY,
        sess TEXT NOT NULL,
        expire INTEGER NOT NULL
      )`,
      
      `CREATE TABLE IF NOT EXISTS tenants (
        id TEXT PRIMARY KEY,
        company_name TEXT NOT NULL,
        cin TEXT,
        gstin TEXT,
        pan TEXT,
        registered_address TEXT,
        city TEXT,
        state TEXT,
        pin_code TEXT,
        phone TEXT,
        email TEXT,
        website TEXT,
        industry_type TEXT,
        subscription_plan TEXT DEFAULT 'trial' NOT NULL,
        is_active INTEGER DEFAULT 1 NOT NULL,
        created_at INTEGER,
        updated_at INTEGER
      )`,
      
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY NOT NULL,
        email TEXT,
        password_hash TEXT,
        first_name TEXT,
        last_name TEXT,
        profile_image_url TEXT,
        role TEXT DEFAULT 'finance_exec' NOT NULL,
        tenant_id TEXT REFERENCES tenants(id),
        tenant_role TEXT DEFAULT 'finance_exec' NOT NULL,
        phone TEXT,
        is_active INTEGER DEFAULT 1 NOT NULL,
        created_at INTEGER,
        updated_at INTEGER
      )`,
      
      `CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        file_name TEXT NOT NULL,
        original_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        file_path TEXT NOT NULL,
        document_type TEXT,
        status TEXT DEFAULT 'uploaded' NOT NULL,
        uploaded_by TEXT REFERENCES users(id) NOT NULL,
        tenant_id TEXT REFERENCES tenants(id) NOT NULL,
        metadata TEXT,
        extracted_data TEXT,
        validation_errors TEXT,
        created_at INTEGER,
        updated_at INTEGER
      )`,
      
      `CREATE TABLE IF NOT EXISTS agent_jobs (
        id TEXT PRIMARY KEY,
        job_id TEXT NOT NULL,
        agent_name TEXT NOT NULL,
        status TEXT DEFAULT 'idle' NOT NULL,
        document_id TEXT REFERENCES documents(id),
        tenant_id TEXT REFERENCES tenants(id) NOT NULL,
        input TEXT,
        output TEXT,
        error TEXT,
        started_at INTEGER,
        completed_at INTEGER,
        created_at INTEGER,
        updated_at INTEGER
      )`,
      
      `CREATE TABLE IF NOT EXISTS journal_entries (
        id TEXT PRIMARY KEY,
        journal_id TEXT NOT NULL,
        date INTEGER NOT NULL,
        account_code TEXT NOT NULL,
        account_name TEXT NOT NULL,
        debit_amount REAL DEFAULT 0,
        credit_amount REAL DEFAULT 0,
        narration TEXT,
        entity TEXT,
        document_id TEXT REFERENCES documents(id),
        tenant_id TEXT REFERENCES tenants(id) NOT NULL,
        created_at INTEGER,
        updated_at INTEGER
      )`,
      
      `CREATE TABLE IF NOT EXISTS audit_trail (
        id TEXT PRIMARY KEY,
        action TEXT NOT NULL,
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        old_values TEXT,
        new_values TEXT,
        user_id TEXT REFERENCES users(id) NOT NULL,
        tenant_id TEXT REFERENCES tenants(id) NOT NULL,
        timestamp INTEGER NOT NULL
      )`
    ];
    
    // Execute table creation
    for (const sql of createTables) {
      sqlite.exec(sql);
      console.log('Created table:', sql.split('(')[0].replace('CREATE TABLE IF NOT EXISTS ', ''));
    }
    
    // Create indexes
    sqlite.exec('CREATE INDEX IF NOT EXISTS IDX_session_expire ON sessions(expire)');
    
    // Create test tenant and user
    const now = Date.now();
    
    const insertTenant = sqlite.prepare(`
      INSERT OR IGNORE INTO tenants 
      (id, company_name, email, subscription_plan, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    
    const insertUser = sqlite.prepare(`
      INSERT OR IGNORE INTO users 
      (id, email, password_hash, first_name, last_name, tenant_id, role, tenant_role, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    insertTenant.run('test-tenant-123', 'Test Company Ltd', 'test@company.com', 'trial', 1, now, now);
    // Generate proper hash for password "secret123"
    const properHash = '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi';
    insertUser.run('test-user-123', 'test@company.com', properHash, 'Test', 'User', 'test-tenant-123', 'finance_exec', 'finance_exec', 1, now, now);
    
    sqlite.close();
    
    console.log('Database initialized successfully!');
    console.log('Test credentials: test@company.com / secret123');
    
  } catch (error) {
    console.error('Database initialization error:', error);
  }
}

initDatabase();