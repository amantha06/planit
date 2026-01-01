#!/usr/bin/env node

/**
 * Quick database checker
 * Checks if all required tables exist
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env from project root
config({ path: join(__dirname, '../.env') });

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('❌ Missing Supabase credentials in .env');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const tables = ['circles', 'circle_members', 'locations', 'events', 'predictions', 'calendar_syncs', 'sharing_preferences'];

async function checkTable(table) {
  try {
    const { error } = await supabase.from(table).select('id').limit(0);
    if (error && error.code === 'PGRST116') {
      return { exists: false, error: 'Table does not exist' };
    }
    if (error) {
      return { exists: false, error: error.message };
    }
    return { exists: true };
  } catch (err) {
    return { exists: false, error: err.message };
  }
}

async function main() {
  console.log('🔍 Checking database tables...\n');
  
  const results = {};
  for (const table of tables) {
    results[table] = await checkTable(table);
  }

  let allGood = true;
  for (const [table, result] of Object.entries(results)) {
    if (result.exists) {
      console.log(`  ✅ ${table}`);
    } else {
      console.log(`  ❌ ${table} - ${result.error}`);
      allGood = false;
    }
  }

  console.log('');

  if (allGood) {
    console.log('✅ All tables exist! Database is ready.\n');
  } else {
    console.log('❌ Missing tables detected.\n');
    console.log('📋 NEXT STEPS:\n');
    console.log('1. Open: https://supabase.com/dashboard/project/arunouabaapjzdvubpdx');
    console.log('2. Click "SQL Editor" in left sidebar');
    console.log('3. Click "New Query"');
    console.log('4. Open file: supabase/migrations/001_initial_schema_simple.sql');
    console.log('5. Copy ALL contents (Cmd+A, Cmd+C)');
    console.log('6. Paste into SQL Editor (Cmd+V)');
    console.log('7. Click "Run" button');
    console.log('8. Should see: "Success. No rows returned"\n');
    console.log('Then run: npm run check-db\n');
  }
}

main().catch(console.error);

