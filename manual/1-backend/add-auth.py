"""Add the GitHub-only auth block to amplify.jsonc.

Usage, from the app folder:
    uv run manual/1-backend/add-auth.py YOUR_GITHUB_CLIENT_ID

Keeps everything else in amplify.jsonc. The client secret stays a
${env:GITHUB_CLIENT_SECRET} reference; the real value goes in
.secrets/client_secrets.env.
"""

import json
import re
import sys
from pathlib import Path

if len(sys.argv) != 2 or sys.argv[1].startswith("YOUR_"):
    sys.exit("Pass your GitHub App client ID: uv run manual/1-backend/add-auth.py <client-id>")

client_id = sys.argv[1]
path = Path("amplify.jsonc")
if not path.exists():
    sys.exit("No amplify.jsonc here. Run this from the app folder after `aws amplifygen3 create`.")

# amplify.jsonc may have // or /* */ comments. Strip them outside strings.
text = path.read_text()
text = re.sub(r'("(?:\\.|[^"\\])*")|//[^\n]*|/\*.*?\*/', lambda m: m.group(1) or "", text, flags=re.S)
config = json.loads(text)

config.setdefault("backend", {})["auth"] = {
    "appName": "Whisker Notes",
    "emailAndPassword": {"enabled": False},
    "socialProviders": {
        "github": {
            "clientId": client_id,
            "clientSecret": "${env:GITHUB_CLIENT_SECRET}",
        }
    },
}

path.write_text(json.dumps(config, indent=2) + "\n")
print("Added GitHub sign-in to amplify.jsonc")
