import urllib.request

long_url = "https://lafayette-define-las-responded.trycloudflare.com"
api_url = f"https://is.gd/create.php?format=simple&url={long_url}"

req = urllib.request.Request(
    api_url, 
    data=None, 
    headers={
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    }
)

try:
    with urllib.request.urlopen(req) as response:
        short_url = response.read().decode('utf-8')
        print(f"Short URL: {short_url}")
        
        # QR Code for short URL
        qr_api = f"https://api.qrserver.com/v1/create-qr-code/?size=300x300&data={short_url}"
        urllib.request.urlretrieve(qr_api, "qrcode_short.png")
        print("QR Code saved to qrcode_short.png")
        
except Exception as e:
    print(f"Error: {e}")
