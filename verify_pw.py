import urllib.request
import http.cookiejar
import json
import sys

BASE_URL = 'http://127.0.0.1:8000'
LOGIN_URL = f'{BASE_URL}/api/login'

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

def verify_password():
    print("Verifying new admin password...")
    
    # Try Old Password (should fail)
    status, _ = request('POST', LOGIN_URL, {'username': 'admin', 'password': 'qkdskatjr'})
    if status == 200:
        print("FAILED: Old password still works!")
        sys.exit(1)
    print("PASS: Old password rejected.")

    # Try New Password (should success)
    status, _ = request('POST', LOGIN_URL, {'username': 'admin', 'password': 'admin1234'})
    if status != 200:
        print(f"FAILED: New password failed to login. Status: {status}")
        sys.exit(1)
    print("PASS: New password login success.")
    
    print("ALL TESTS PASSED")

if __name__ == "__main__":
    verify_password()
