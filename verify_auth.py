import urllib.request
import urllib.parse
import http.cookiejar
import json
import sys

BASE_URL = 'http://127.0.0.1:8000'
LOGIN_URL = f'{BASE_URL}/api/login'
LOGOUT_URL = f'{BASE_URL}/api/logout'
DIARY_URL = f'{BASE_URL}/api/diaries'

# Setup session with cookies
cj = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))

def request(method, url, data=None):
    if data:
        data = json.dumps(data).encode('utf-8')
    
    req = urllib.request.Request(url, data=data, method=method)
    if data:
        req.add_header('Content-Type', 'application/json')
    
    try:
        with opener.open(req) as response:
            return response.status, json.loads(response.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode()) if e.fp else {}

def test_auth_flow():
    print("Starting Auth Verification (urllib)...")
    
    # 1. Unauthenticated Access
    status, _ = request('GET', DIARY_URL)
    if status != 401:
        print(f"FAILED: Expected 401 for unauth access, got {status}")
        sys.exit(1)
    print("PASS: Unauthenticated access blocked.")

    # 2. Login Admin
    print("Logging in as admin...")
    status, res = request('POST', LOGIN_URL, {'username': 'admin', 'password': 'qkdskatjr'})
    if status != 200:
        print(f"FAILED: Admin login failed. {res}")
        sys.exit(1)
    print("PASS: Admin login success.")

    # 3. Check Admin Data
    status, admin_diaries = request('GET', DIARY_URL)
    if status != 200:
        print(f"FAILED: Failed to get admin diaries. {status}")
        sys.exit(1)
    print(f"PASS: Admin access verified. Found {len(admin_diaries)} entries.")

    # Create distinct admin entry
    admin_entry_content = "Admin Secret Entry"
    status, res = request('POST', DIARY_URL, {'content': admin_entry_content, 'date': '2099-01-01'})
    if status != 201:
        print(f"FAILED: Could not create admin entry.")
        sys.exit(1)
    admin_entry_id = res['id']
    print("PASS: Created admin entry.")

    # 4. Logout
    request('POST', LOGOUT_URL)
    
    # 5. Login User1
    print("Logging in as user1...")
    status, res = request('POST', LOGIN_URL, {'username': 'user1', 'password': 'qkdskatjr'})
    if status != 200:
        print(f"FAILED: User1 login failed.")
        sys.exit(1)
    
    # 6. Check User1 Isolation
    status, user1_diaries = request('GET', DIARY_URL)
    for d in user1_diaries:
        if d['content'] == admin_entry_content:
            print("FAILED: Data Leaked! User1 can see Admin's entry.")
            sys.exit(1)
    print("PASS: User1 cannot see Admin's data.")

    # Create distinct user1 entry
    user1_content = "User1 Secret Entry"
    status, res = request('POST', DIARY_URL, {'content': user1_content, 'date': '2099-01-01'})
    user1_entry_id = res['id']
    print("PASS: Created User1 entry.")

    # 7. Logout and Check Admin Isolation
    request('POST', LOGOUT_URL)
    
    # Force cookie clear/reset isn't strictly needed as logout clears session on server,
    # but let's just proceed.
    
    status, _ = request('POST', LOGIN_URL, {'username': 'admin', 'password': 'qkdskatjr'})
    status, admin_diaries_again = request('GET', DIARY_URL)
    
    found_own = False
    found_other = False
    for d in admin_diaries_again:
        if d['content'] == admin_entry_content: found_own = True
        if d['content'] == user1_content: found_other = True
    
    if not found_own:
        print("FAILED: Admin lost their own data!")
        sys.exit(1)
    if found_other:
        print("FAILED: Admin can see User1's data (Data Leaked)!")
        sys.exit(1)
    
    print("PASS: Data isolation verified both ways.")

    # Cleanup
    request('DELETE', f'{DIARY_URL}/{admin_entry_id}')
    
    # Login again as user1 to delete
    request('POST', LOGOUT_URL)
    request('POST', LOGIN_URL, {'username': 'user1', 'password': 'qkdskatjr'})
    request('DELETE', f'{DIARY_URL}/{user1_entry_id}')

    print("\nALL TESTS PASSED!")

if __name__ == "__main__":
    test_auth_flow()
