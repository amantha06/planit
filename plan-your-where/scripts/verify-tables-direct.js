#!/usr/bin/env node

/**
 * Direct table verification - bypasses schema cache
 */

import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

config({ path: join(__dirname, '../.env') });

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('❌ Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function verifyTables() {
  console.log('🔍 Verifying tables with direct queries...\n');
  
  const tables = ['circles', 'circle_members', 'locations', 'events', 'predictions', 'calendar_syncs', 'sharing_preferences'];
  
  for (const table of tables) {
    try {
      // Try a direct RPC call or raw query
      const { data, error } = await supabase.rpc('exec_sql', {
        query: `SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = '${table}'`
      }).catch(async () => {
        // Fallback: try to query the table directly
        return await supabase.from(table).select('*').limit(0);
      });
      
      if (error) {
        // Try direct query
        const { error: directError } = await supabase.from(table).select('id').limit(1);
        if (directError) {
          console.log(`  ❌ ${table} - ${directError.message}`);
        } else {
          console.log(`  ✅ ${table}`);
        }
      } else {
        console.log(`  ✅ ${table}`);
      }
    } catch (err) {
      // Last resort: try direct select
      try {
        const { error } = await supabase.from(table).select('id').limit(0);
        if (error && error.code === 'PGRST116') {
          console.log(`  ❌ ${table} - Table does not exist`);
        } else if (error) {
          console.log(`  ⚠️  ${table} - ${error.message}`);
        } else {
          console.log(`  ✅ ${table}`);
        }
      } catch (e) {
        console.log(`  ❌ ${table} - ${e.message}`);
      }
    }
  }
  
  console.log('\n💡 If tables show ❌, please:');
  console.log('1. Go to Supabase Dashboard → Table Editor');
  console.log('2. Check if tables are listed there');
  console.log('3. If not, run the migration again in SQL Editor');
  console.log('4. If yes, the schema cache may need to refresh (wait 1-2 minutes)');
}

verifyTables().catch(console.error);

