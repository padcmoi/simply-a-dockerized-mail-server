"""The mail providers the page offers, with what their IMAP needs. signIn names the
provider whose own sign-in the page offers when its keys are set."""

PRESETS = [
    {"id": "gmail", "name": "Gmail, Google Workspace", "host": "imap.gmail.com", "port": 993, "security": "tls", "hint": "gmail", "signIn": "google"},
    {"id": "microsoft", "name": "Outlook.com, Hotmail, Microsoft 365", "host": "outlook.office365.com", "port": 993, "security": "tls", "hint": "microsoft", "signIn": "microsoft"},
    {"id": "yahoo", "name": "Yahoo Mail", "host": "imap.mail.yahoo.com", "port": 993, "security": "tls", "hint": "app_password"},
    {"id": "icloud", "name": "iCloud Mail", "host": "imap.mail.me.com", "port": 993, "security": "tls", "hint": "app_password"},
    {"id": "aol", "name": "AOL Mail", "host": "imap.aol.com", "port": 993, "security": "tls", "hint": "app_password"},
    {"id": "orange", "name": "Orange", "host": "imap.orange.fr", "port": 993, "security": "tls", "hint": None},
    {"id": "free", "name": "Free", "host": "imap.free.fr", "port": 993, "security": "tls", "hint": None},
    {"id": "sfr", "name": "SFR", "host": "imap.sfr.fr", "port": 993, "security": "tls", "hint": None},
    {"id": "laposte", "name": "La Poste", "host": "imap.laposte.net", "port": 993, "security": "tls", "hint": None},
    {"id": "ovh", "name": "OVHcloud MX Plan", "host": "ssl0.ovh.net", "port": 993, "security": "tls", "hint": None},
    {"id": "ionos", "name": "IONOS", "host": "imap.ionos.fr", "port": 993, "security": "tls", "hint": None},
    {"id": "infomaniak", "name": "Infomaniak", "host": "mail.infomaniak.com", "port": 993, "security": "tls", "hint": None},
    {"id": "zoho", "name": "Zoho Mail (EU)", "host": "imap.zoho.eu", "port": 993, "security": "tls", "hint": "app_password"},
]
