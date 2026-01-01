#!/usr/bin/env python3
"""
Quick script to get a user ID from the database
"""

import os
import httpx
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    print("❌ SUPABASE_URL and SUPABASE_KEY must be set in .env")
    exit(1)

# Try to get user ID from locations table
try:
    url = f"{SUPABASE_URL}/rest/v1/locations"
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json"
    }
    
    response = httpx.get(url, headers=headers, params={"select": "user_id", "limit": "1"})
    
    if response.status_code == 200:
        data = response.json()
        if data and len(data) > 0:
            user_id = data[0]["user_id"]
            print(f"✅ Found user ID:")
            print(f"   {user_id}")
            print("")
            print("Run the demo with:")
            print(f"   python3 demo_predictions.py {user_id}")
        else:
            print("❌ No users found in locations table")
            print("")
            print("To get a user ID:")
            print("1. Go to: https://supabase.com/dashboard/project/arunouabaapjzdvubpdx/auth/users")
            print("2. Copy any user UUID")
            print("3. Or sign up a test user in your app first")
    else:
        print(f"❌ Error querying database: {response.status_code}")
        print(response.text)
        print("")
        print("To get a user ID manually:")
        print("1. Go to: https://supabase.com/dashboard/project/arunouabaapjzdvubpdx/auth/users")
        print("2. Copy any user UUID")
        
except Exception as e:
    print(f"❌ Error: {e}")
    print("")
    print("To get a user ID manually:")
    print("1. Go to: https://supabase.com/dashboard/project/arunouabaapjzdvubpdx/auth/users")
    print("2. Copy any user UUID")

