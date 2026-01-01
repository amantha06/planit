#!/bin/bash

# Open the migration file and Supabase dashboard

echo "📋 Opening migration file and Supabase dashboard..."
echo ""

# Get the project directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
MIGRATION_FILE="$PROJECT_DIR/supabase/migrations/001_initial_schema_simple.sql"

# Open migration file in default editor
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    open -a "TextEdit" "$MIGRATION_FILE" 2>/dev/null || open "$MIGRATION_FILE"
    open "https://supabase.com/dashboard/project/arunouabaapjzdvubpdx/sql/new"
else
    # Linux/Windows
    xdg-open "$MIGRATION_FILE" 2>/dev/null || echo "Please open: $MIGRATION_FILE"
    xdg-open "https://supabase.com/dashboard/project/arunouabaapjzdvubpdx/sql/new" 2>/dev/null
fi

echo "✅ Migration file and Supabase dashboard should be open"
echo ""
echo "📝 Instructions:"
echo "1. Copy ALL contents from the migration file (Cmd/Ctrl+A, then Cmd/Ctrl+C)"
echo "2. Paste into the SQL Editor in the browser (Cmd/Ctrl+V)"
echo "3. Click 'Run' button (or press Cmd/Ctrl+Enter)"
echo "4. You should see: 'Success. No rows returned'"
echo ""
echo "Then run: npm run check-db"

