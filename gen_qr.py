import urllib.request

# Fixed URL using Localtunnel
url = "https://pulse-grid-ssson.serveo.net"

print(f"Generating QR for: {url}")

# QR Code Generator API
qr_api = f"https://api.qrserver.com/v1/create-qr-code/?size=300x300&data={url}"

try:
    urllib.request.urlretrieve(qr_api, "qrcode_fixed.png")
    print("QR Code saved to qrcode_fixed.png")
except Exception as e:
    print(f"Error: {e}")
