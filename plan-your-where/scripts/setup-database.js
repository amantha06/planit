#!/usr/bin/env node

/**
 * Database Setup Script
 * This script helps verify and set up the database tables
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { config } from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
config({ path: join(__dirname, '../.env') });

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('❌ Error: Missing Supabase credentials in .env file');
  console.error('Please set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function checkTables() {
  console.log('🔍 Checking database tables...\n');
  
  const tables = [
    'circles',
    'circle_members',
    'locations',
    'events',
    'predictions',
    'calendar_syncs',
    'sharing_preferences'
  ];

  const results = {};
  
  for (const table of tables) {
    try {
      const { data, error } = await supabase
        .from(table)
        .select('id')
        .limit(1);
      
      if (error) {
        if (error.code === 'PGRST116' || error.message.includes('does not exist')) {
          results[table] = { exists: false, error: 'Table does not exist' };
        } else {
          results[table] = { exists: false, error: error.message };
        }
      } else {
        results[table] = { exists: true };
      }
    } catch (err) {
      results[table] = { exists: false, error: err.message };
    }
  }

  return results;
}

async function main() {
  console.log('🚀 PlanIt Database Setup Checker\n');
  console.log(`📡 Connecting to: ${SUPABASE_URL?.substring(0, 30)}...\n`);

  const results = await checkTables();

  console.log('📊 Table Status:\n');
  let allExist = true;
  
  for (const [table, status] of Object.entries(results)) {
    if (status.exists) {
      console.log(`  ✅ ${table}`);
    } else {
      console.log(`  ❌ ${table} - ${status.error}`);
      allExist = false;
    }
  }

  console.log('\n');

  if (allExist) {
    console.log('✅ All tables exist! Your database is set up correctly.\n');
  } else {
    console.log('❌ Some tables are missing. You need to run the migration.\n');
    console.log('📝 To fix this:\n');
    console.log('1. Go to your Supabase dashboard: https://supabase.com/dashboard');
    console.log('2. Select your project');
    console.log('3. Click "SQL Editor" in the left sidebar');
    console.log('4. Click "New Query"');
    console.log('5. Open the file: supabase/migrations/001_initial_schema_simple.sql');
    console.log('6. Copy ALL the contents and paste into SQL Editor');
    console.log('7. Click "Run" (or press Cmd/Ctrl+Enter)');
    console.log('8. You should see "Success. No rows returned"');
    console.log('\nThen run this script again to verify.\n');
  }
}

main().catch(console.error);

