#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');

// Create a script to run both client and server for local development
function runCommand(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: 'inherit',
      ...options
    });

    child.on('close', (code) => {
      if (code === 0) {
        resolve(code);
      } else {
        reject(new Error(`Command failed with exit code ${code}`));
      }
    });
  });
}

async function main() {
  console.log('🚀 Starting QRT Closure Platform in Local Development Mode...');
  
  try {
    // Set environment variable for local development
    process.env.LOCAL_DEV = 'true';
    process.env.NODE_ENV = 'development';
    
    // Start server in background
    console.log('📡 Starting backend server...');
    const serverProcess = spawn('npm', ['run', 'dev:server'], {
      stdio: 'inherit',
      env: {
        ...process.env,
        LOCAL_DEV: 'true',
        PORT: '8000'
      }
    });

    // Wait a bit for server to start
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Start client
    console.log('🎨 Starting frontend client...');
    const clientProcess = spawn('npm', ['run', 'dev:client'], {
      stdio: 'inherit'
    });

    // Handle graceful shutdown
    const cleanup = () => {
      console.log('\n🛑 Shutting down servers...');
      serverProcess.kill();
      clientProcess.kill();
      process.exit(0);
    };

    process.on('SIGINT', cleanup);
    process.on('SIGTERM', cleanup);

    // Wait for both processes
    await Promise.all([
      new Promise((resolve, reject) => {
        serverProcess.on('close', resolve);
        serverProcess.on('error', reject);
      }),
      new Promise((resolve, reject) => {
        clientProcess.on('close', resolve);
        clientProcess.on('error', reject);
      })
    ]);

  } catch (error) {
    console.error('❌ Error starting development servers:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}