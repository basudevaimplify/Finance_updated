#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function createEnvFromExample() {
  const envExamplePath = path.join(__dirname, '..', '.env.example');
  const envPath = path.join(__dirname, '..', '.env');

  if (!fs.existsSync(envPath)) {
    if (fs.existsSync(envExamplePath)) {
      fs.copyFileSync(envExamplePath, envPath);
      console.log('✅ Created .env from .env.example');
      console.log('📝 Please update .env with your database credentials and API keys');
    } else {
      console.log('❌ .env.example not found. Please create it manually.');
    }
  } else {
    console.log('✅ .env file already exists');
  }
}

function installDependencies() {
  console.log('📦 Installing dependencies...');
  
  try {
    // Install root dependencies
    console.log('Installing root dependencies...');
    execSync('npm install', { stdio: 'inherit' });

    // Install client dependencies
    if (fs.existsSync('client/package.json')) {
      console.log('Installing client dependencies...');
      execSync('cd client && npm install', { stdio: 'inherit', shell: true });
    }

    // Install server dependencies  
    if (fs.existsSync('server/package.json')) {
      console.log('Installing server dependencies...');
      execSync('cd server && npm install', { stdio: 'inherit', shell: true });
    }

    console.log('✅ All dependencies installed successfully');
  } catch (error) {
    console.error('❌ Error installing dependencies:', error.message);
    process.exit(1);
  }
}

function main() {
  console.log('🔧 Setting up QRT Closure Platform for local development...\n');
  
  createEnvFromExample();
  installDependencies();
  
  console.log('\n🎉 Setup complete!');
  console.log('\n📋 Next steps:');
  console.log('1. Update .env with your PostgreSQL database URL');
  console.log('2. Add your API keys for Anthropic and OpenAI');
  console.log('3. Run: npm run dev');
  console.log('\n🌐 The app will be available at:');
  console.log('   Frontend: http://localhost:5173');
  console.log('   Backend:  http://localhost:8000');
}

if (require.main === module) {
  main();
}