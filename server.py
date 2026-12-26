# Gomeroi Solutions CRM - Shared Backend
# Simple FastAPI + SQLite server for multi-user live data

from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from pydantic import BaseModel
from typing import Optional, List
import sqlite3
import json
import os
from datetime import datetime
import secrets

app = FastAPI(title="Gomeroi Solutions CRM")
security = HTTPBasic()

# Allow frontend from anywhere (for team sharing)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_PATH = "crm.db"

# Basic Auth credentials from environment (set these in Render dashboard)
CRM_USERNAME = os.environ.get("CRM_USERNAME", "admin")
CRM_PASSWORD = os.environ.get("CRM_PASSWORD", "changeme")

def verify_credentials(credentials: HTTPBasicCredentials = Depends(security)):
    correct_username = secrets.compare_digest(credentials.username, CRM_USERNAME)
    correct_password = secrets.compare_digest(credentials.password, CRM_PASSWORD)
    if not (correct_username and correct_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Basic"},
        )
    return credentials.username

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS contacts (
        id TEXT PRIMARY KEY, name TEXT, company TEXT, email TEXT,
        phone TEXT, position TEXT, address TEXT, notes TEXT, created TEXT
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS leads (
        id TEXT PRIMARY KEY, name TEXT, company TEXT, email TEXT,
        phone TEXT, source TEXT, status TEXT, value REAL, notes TEXT, created TEXT
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS deals (
        id TEXT PRIMARY KEY, title TEXT, contactId TEXT, value REAL,
        stage TEXT, expectedClose TEXT, notes TEXT, created TEXT
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS activity (
        id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT, time TEXT
    )''')
    conn.commit()
    conn.close()

# Seed real contacts from Gmail on first run
def seed_if_empty():
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT COUNT(*) FROM contacts")
    if c.fetchone()[0] == 0:
        now = datetime.utcnow().isoformat()
        contacts = [
            ("c1", "Nadia Galindo", "Easy Signs", "sales@easysigns.com.au", "", "Sales", "", "Invoice / consignment follow-up (Border Express)", now),
            ("c2", "Marie Hei Hei", "Easy Signs", "sales@easysigns.com.au", "", "Sales", "", "RFQ responses - Central Highlands", now),
            ("c3", "Lachlan Kerr", "Easy Signs", "sales@easysigns.com.au", "", "Sales", "", "RFQ / Central Highlands Regional Council", now),
            ("c4", "Kacey Newton", "Artcraft", "KNewton@artcraft.com.au", "07 3248 4848", "Sales Coordinator", "", "Quote for RFQ-GHAC-261209", now),
            ("c5", "Platinum Signs Team", "Platinum Signs", "info@platinumsigns.com.au", "", "Sales", "", "Quote Q-10617 for EST08515 Gate ID Signage", now),
            ("c6", "LC Signage", "LC Signage / SignShop Online", "signshoponline@outlook.com", "0468 967 064", "", "", "Quote QU-0505 history", now),
            ("c7", "National Safety Products", "National Safety Products", "info@nationalsafetyproducts.com.au", "", "", "", "RFQ sent for Central Highlands", now),
            ("c8", "Conrad", "Gomeroi Solutions", "conradxu1@gmail.com", "", "", "", "Internal - tender updates", now),
            ("c9", "Ansel Barragan Chen", "Remonta Services", "ansel.bc@remontaservices.com.au", "", "", "", "Forwarded EST08515 quote", now),
            ("c10", "Mark Beetlestone", "PC Building / Puch Construction", "", "", "", "", "Client - RAAF WLM / EST08515", now),
            ("c11", "Tarun Mallidi", "PC Building", "", "", "", "Brighton Le Sands NSW", "Delivery contact", now),
        ]
        c.executemany("INSERT INTO contacts VALUES (?,?,?,?,?,?,?,?,?)", contacts)
        c.execute("INSERT INTO activity (text, time) VALUES (?, ?)", ("Real contacts loaded from Gmail", now))
        conn.commit()
    conn.close()

init_db()
seed_if_empty()

# Models
class Contact(BaseModel):
    id: Optional[str] = None
    name: str
    company: Optional[str] = ""
    email: Optional[str] = ""
    phone: Optional[str] = ""
    position: Optional[str] = ""
    address: Optional[str] = ""
    notes: Optional[str] = ""

class Lead(BaseModel):
    id: Optional[str] = None
    name: str
    company: Optional[str] = ""
    email: Optional[str] = ""
    phone: Optional[str] = ""
    source: Optional[str] = "Website"
    status: Optional[str] = "new"
    value: Optional[float] = 0
    notes: Optional[str] = ""

class Deal(BaseModel):
    id: Optional[str] = None
    title: str
    contactId: Optional[str] = ""
    value: Optional[float] = 0
    stage: Optional[str] = "prospecting"
    expectedClose: Optional[str] = ""
    notes: Optional[str] = ""

def uid():
    return datetime.utcnow().strftime("%Y%m%d%H%M%S") + os.urandom(3).hex()

# Endpoints (all protected by Basic Auth)
@app.get("/api/data")
def get_all_data(username: str = Depends(verify_credentials)):
    conn = get_db()
    c = conn.cursor()
    contacts = [dict(r) for r in c.execute("SELECT * FROM contacts ORDER BY created DESC")]
    leads = [dict(r) for r in c.execute("SELECT * FROM leads ORDER BY created DESC")]
    deals = [dict(r) for r in c.execute("SELECT * FROM deals ORDER BY created DESC")]
    activity = [dict(r) for r in c.execute("SELECT text, time FROM activity ORDER BY id DESC LIMIT 20")]
    conn.close()
    return {"contacts": contacts, "leads": leads, "deals": deals, "activity": activity}

@app.post("/api/contacts")
def create_or_update_contact(item: Contact, username: str = Depends(verify_credentials)):
    conn = get_db()
    c = conn.cursor()
    item_id = item.id or uid()
    now = datetime.utcnow().isoformat()
    c.execute('''INSERT OR REPLACE INTO contacts 
        (id, name, company, email, phone, position, address, notes, created)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT created FROM contacts WHERE id=?), ?))''',
        (item_id, item.name, item.company, item.email, item.phone, item.position, item.address, item.notes, item_id, now))
    c.execute("INSERT INTO activity (text, time) VALUES (?, ?)", (f"{'Updated' if item.id else 'Added'} contact: {item.name}", now))
    conn.commit()
    conn.close()
    return {"id": item_id}

@app.delete("/api/contacts/{item_id}")
def delete_contact(item_id: str, username: str = Depends(verify_credentials)):
    conn = get_db()
    c = conn.cursor()
    c.execute("DELETE FROM contacts WHERE id=?", (item_id,))
    c.execute("INSERT INTO activity (text, time) VALUES (?, ?)", (f"Deleted contact", datetime.utcnow().isoformat()))
    conn.commit()
    conn.close()
    return {"ok": True}

@app.post("/api/leads")
def create_or_update_lead(item: Lead, username: str = Depends(verify_credentials)):
    conn = get_db()
    c = conn.cursor()
    item_id = item.id or uid()
    now = datetime.utcnow().isoformat()
    c.execute('''INSERT OR REPLACE INTO leads 
        (id, name, company, email, phone, source, status, value, notes, created)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT created FROM leads WHERE id=?), ?))''',
        (item_id, item.name, item.company, item.email, item.phone, item.source, item.status, item.value, item.notes, item_id, now))
    c.execute("INSERT INTO activity (text, time) VALUES (?, ?)", (f"{'Updated' if item.id else 'Added'} lead: {item.name}", now))
    conn.commit()
    conn.close()
    return {"id": item_id}

@app.delete("/api/leads/{item_id}")
def delete_lead(item_id: str, username: str = Depends(verify_credentials)):
    conn = get_db()
    c = conn.cursor()
    c.execute("DELETE FROM leads WHERE id=?", (item_id,))
    c.execute("INSERT INTO activity (text, time) VALUES (?, ?)", ("Deleted lead", datetime.utcnow().isoformat()))
    conn.commit()
    conn.close()
    return {"ok": True}

@app.post("/api/leads/{item_id}/convert")
def convert_lead(item_id: str, username: str = Depends(verify_credentials)):
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT * FROM leads WHERE id=?", (item_id,))
    lead = c.fetchone()
    if not lead:
        raise HTTPException(404, "Lead not found")
    lead = dict(lead)
    contact_id = uid()
    now = datetime.utcnow().isoformat()
    c.execute('''INSERT INTO contacts (id, name, company, email, phone, position, address, notes, created)
        VALUES (?, ?, ?, ?, ?, '', '', ?, ?)''',
        (contact_id, lead["name"], lead["company"], lead["email"], lead["phone"], lead["notes"], now))
    c.execute("DELETE FROM leads WHERE id=?", (item_id,))
    c.execute("INSERT INTO activity (text, time) VALUES (?, ?)", (f"Converted lead {lead['name']} to contact", now))
    conn.commit()
    conn.close()
    return {"contactId": contact_id}

@app.post("/api/deals")
def create_or_update_deal(item: Deal, username: str = Depends(verify_credentials)):
    conn = get_db()
    c = conn.cursor()
    item_id = item.id or uid()
    now = datetime.utcnow().isoformat()
    c.execute('''INSERT OR REPLACE INTO deals 
        (id, title, contactId, value, stage, expectedClose, notes, created)
        VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT created FROM deals WHERE id=?), ?))''',
        (item_id, item.title, item.contactId, item.value, item.stage, item.expectedClose, item.notes, item_id, now))
    c.execute("INSERT INTO activity (text, time) VALUES (?, ?)", (f"{'Updated' if item.id else 'Added'} deal: {item.title}", now))
    conn.commit()
    conn.close()
    return {"id": item_id}

@app.delete("/api/deals/{item_id}")
def delete_deal(item_id: str, username: str = Depends(verify_credentials)):
    conn = get_db()
    c = conn.cursor()
    c.execute("DELETE FROM deals WHERE id=?", (item_id,))
    c.execute("INSERT INTO activity (text, time) VALUES (?, ?)", ("Deleted deal", datetime.utcnow().isoformat()))
    conn.commit()
    conn.close()
    return {"ok": True}

# Serve the frontend (also protected)
@app.get("/")
def serve_index(username: str = Depends(verify_credentials)):
    from fastapi.responses import FileResponse
    return FileResponse("index.html")

app.mount("/", StaticFiles(directory=".", html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8000))
    print(f"Starting Gomeroi Solutions CRM server on port {port}...")
    print("Open http://localhost:{port} in your browser (local)")
    print("Or share the public URL once deployed")
    uvicorn.run(app, host="0.0.0.0", port=port)
