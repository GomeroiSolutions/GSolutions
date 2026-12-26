// Gomeroi Solutions CRM - Shared / Live Version
// Connects to the backend server for multi-user live data

const API_BASE = '';  // Empty = same server. Change to 'http://YOUR_IP:8000' if needed

let state = {
  contacts: [],
  leads: [],
  deals: [],
  activity: []
};

let currentView = 'dashboard';
let editingId = null;
let editingType = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  setupNavigation();
  setupModal();
  setupSearch();
  setupImportExport();
  loadData();
});

async function loadData() {
  try {
    const res = await fetch(`${API_BASE}/api/data`);
    if (!res.ok) throw new Error('Server not reachable');
    state = await res.json();
    render();
  } catch (e) {
    console.error(e);
    alert('Could not connect to the CRM server.\n\nMake sure the server is running (see README).');
    state = { contacts: [], leads: [], deals: [], activity: [] };
    render();
  }
}

function setupNavigation() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentView = btn.dataset.view;
      document.getElementById('view-title').textContent = 
        currentView.charAt(0).toUpperCase() + currentView.slice(1);
      render();
    });
  });
}

function setupSearch() {
  document.getElementById('global-search').addEventListener('input', (e) => {
    render(e.target.value.toLowerCase());
  });
}

function setupImportExport() {
  document.getElementById('export-btn').addEventListener('click', async () => {
    await loadData();
    const data = JSON.stringify(state, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gomeroi-crm-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Import is disabled in shared mode for safety (or could be added later)
  document.getElementById('import-btn').style.display = 'none';
}

function setupModal() {
  const modal = document.getElementById('modal');
  const closeBtn = modal.querySelector('.close');
  closeBtn.onclick = () => modal.classList.add('hidden');
  window.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };

  document.getElementById('add-btn').addEventListener('click', () => openModal());
  document.getElementById('item-form').addEventListener('submit', handleFormSubmit);
}

function openModal(type = currentView, item = null) {
  if (type === 'dashboard') type = 'contacts';
  editingType = type;
  editingId = item ? item.id : null;

  const form = document.getElementById('item-form');
  const title = document.getElementById('modal-title');
  title.textContent = item ? `Edit ${type.slice(0, -1)}` : `Add ${type.slice(0, -1)}`;

  form.innerHTML = getFormFields(type, item);
  document.getElementById('modal').classList.remove('hidden');
}

function getFormFields(type, item) {
  const data = item || {};
  const esc = (v) => (v || '').toString().replace(/"/g, '"').replace(/</g, '<');
  if (type === 'contacts') {
    return `
      <div class="form-group"><label>Name *</label><input name="name" required value="${esc(data.name)}"></div>
      <div class="form-group"><label>Company</label><input name="company" value="${esc(data.company)}"></div>
      <div class="form-group"><label>Email</label><input name="email" type="email" value="${esc(data.email)}"></div>
      <div class="form-group"><label>Phone</label><input name="phone" value="${esc(data.phone)}"></div>
      <div class="form-group"><label>Position</label><input name="position" value="${esc(data.position)}"></div>
      <div class="form-group"><label>Address</label><input name="address" value="${esc(data.address)}"></div>
      <div class="form-group"><label>Notes</label><textarea name="notes">${esc(data.notes)}</textarea></div>
      <div class="form-actions">
        <button type="button" class="btn-secondary" onclick="document.getElementById('modal').classList.add('hidden')">Cancel</button>
        <button type="submit" class="btn-primary">Save</button>
      </div>
    `;
  } else if (type === 'leads') {
    return `
      <div class="form-group"><label>Name *</label><input name="name" required value="${esc(data.name)}"></div>
      <div class="form-group"><label>Company</label><input name="company" value="${esc(data.company)}"></div>
      <div class="form-group"><label>Email</label><input name="email" type="email" value="${esc(data.email)}"></div>
      <div class="form-group"><label>Phone</label><input name="phone" value="${esc(data.phone)}"></div>
      <div class="form-group"><label>Source</label>
        <select name="source">
          <option value="Website" ${data.source === 'Website' ? 'selected' : ''}>Website</option>
          <option value="Referral" ${data.source === 'Referral' ? 'selected' : ''}>Referral</option>
          <option value="Cold Call" ${data.source === 'Cold Call' ? 'selected' : ''}>Cold Call</option>
          <option value="Event" ${data.source === 'Event' ? 'selected' : ''}>Event</option>
          <option value="Other" ${data.source === 'Other' ? 'selected' : ''}>Other</option>
        </select>
      </div>
      <div class="form-group"><label>Status</label>
        <select name="status">
          <option value="new" ${data.status === 'new' ? 'selected' : ''}>New</option>
          <option value="contacted" ${data.status === 'contacted' ? 'selected' : ''}>Contacted</option>
          <option value="qualified" ${data.status === 'qualified' ? 'selected' : ''}>Qualified</option>
          <option value="lost" ${data.status === 'lost' ? 'selected' : ''}>Lost</option>
        </select>
      </div>
      <div class="form-group"><label>Estimated Value ($)</label><input name="value" type="number" value="${data.value || ''}"></div>
      <div class="form-group"><label>Notes</label><textarea name="notes">${esc(data.notes)}</textarea></div>
      <div class="form-actions">
        <button type="button" class="btn-secondary" onclick="document.getElementById('modal').classList.add('hidden')">Cancel</button>
        <button type="submit" class="btn-primary">Save</button>
      </div>
    `;
  } else if (type === 'deals') {
    const contactOptions = state.contacts.map(c => 
      `<option value="${c.id}" ${data.contactId === c.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.company || 'No company')})</option>`
    ).join('');
    return `
      <div class="form-group"><label>Title *</label><input name="title" required value="${esc(data.title)}"></div>
      <div class="form-group"><label>Contact</label>
        <select name="contactId">
          <option value="">-- None --</option>
          ${contactOptions}
        </select>
      </div>
      <div class="form-group"><label>Value ($)</label><input name="value" type="number" value="${data.value || ''}"></div>
      <div class="form-group"><label>Stage</label>
        <select name="stage">
          <option value="prospecting" ${data.stage === 'prospecting' ? 'selected' : ''}>Prospecting</option>
          <option value="proposal" ${data.stage === 'proposal' ? 'selected' : ''}>Proposal</option>
          <option value="negotiation" ${data.stage === 'negotiation' ? 'selected' : ''}>Negotiation</option>
          <option value="won" ${data.stage === 'won' ? 'selected' : ''}>Won</option>
          <option value="lost" ${data.stage === 'lost' ? 'selected' : ''}>Lost</option>
        </select>
      </div>
      <div class="form-group"><label>Expected Close</label><input name="expectedClose" type="date" value="${data.expectedClose || ''}"></div>
      <div class="form-group"><label>Notes</label><textarea name="notes">${esc(data.notes)}</textarea></div>
      <div class="form-actions">
        <button type="button" class="btn-secondary" onclick="document.getElementById('modal').classList.add('hidden')">Cancel</button>
        <button type="submit" class="btn-primary">Save</button>
      </div>
    `;
  }
  return '';
}

async function handleFormSubmit(e) {
  e.preventDefault();
  const formData = new FormData(e.target);
  const item = Object.fromEntries(formData.entries());
  if (editingId) item.id = editingId;
  if (item.value) item.value = parseFloat(item.value) || 0;

  try {
    const endpoint = editingType === 'contacts' ? '/api/contacts' :
                     editingType === 'leads' ? '/api/leads' : '/api/deals';
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item)
    });
    if (!res.ok) throw new Error('Save failed');
    document.getElementById('modal').classList.add('hidden');
    await loadData();
  } catch (err) {
    alert('Failed to save. Is the server running?');
  }
}

async function deleteItem(type, id) {
  if (!confirm('Are you sure you want to delete this item?')) return;
  try {
    const endpoint = type === 'contacts' ? `/api/contacts/${id}` :
                     type === 'leads' ? `/api/leads/${id}` : `/api/deals/${id}`;
    const res = await fetch(`${API_BASE}${endpoint}`, { method: 'DELETE' });
    if (!res.ok) throw new Error();
    await loadData();
  } catch (e) {
    alert('Delete failed');
  }
}

async function convertLead(leadId) {
  try {
    const res = await fetch(`${API_BASE}/api/leads/${leadId}/convert`, { method: 'POST' });
    if (!res.ok) throw new Error();
    await loadData();
    alert('Lead converted to Contact!');
  } catch (e) {
    alert('Conversion failed');
  }
}

function render(search = '') {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(`${currentView}-view`).classList.add('active');

  document.getElementById('stat-contacts').textContent = state.contacts.length;
  document.getElementById('stat-leads').textContent = state.leads.length;
  const openDeals = state.deals.filter(d => !['won','lost'].includes(d.stage));
  document.getElementById('stat-deals').textContent = openDeals.length;
  const pipelineValue = openDeals.reduce((sum, d) => sum + (d.value || 0), 0);
  document.getElementById('stat-value').textContent = '$' + pipelineValue.toLocaleString();

  const activityList = document.getElementById('recent-activity');
  activityList.innerHTML = (state.activity || []).slice(0, 8).map(a => 
    `<li>${a.text} <small style="color:#6b7280">(${new Date(a.time).toLocaleDateString()})</small></li>`
  ).join('') || '<li>No recent activity</li>';

  if (currentView === 'contacts') renderContacts(search);
  if (currentView === 'leads') renderLeads(search);
  if (currentView === 'deals') renderDeals(search);
}

function renderContacts(search) {
  const tbody = document.querySelector('#contacts-table tbody');
  const filtered = state.contacts.filter(c => 
    !search || 
    (c.name || '').toLowerCase().includes(search) || 
    (c.company || '').toLowerCase().includes(search) ||
    (c.email || '').toLowerCase().includes(search)
  );
  tbody.innerHTML = filtered.map(c => `
    <tr>
      <td><strong>${escapeHtml(c.name)}</strong></td>
      <td>${escapeHtml(c.company || '-')}</td>
      <td>${escapeHtml(c.email || '-')}</td>
      <td>${escapeHtml(c.phone || '-')}</td>
      <td>${escapeHtml(c.position || '-')}</td>
      <td>
        <button class="btn-small btn-secondary edit-btn" data-type="contacts" data-id="${c.id}">Edit</button>
        <button class="btn-small btn-danger" onclick="deleteItem('contacts', '${c.id}')">Delete</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="6" style="text-align:center;padding:40px;color:#6b7280">No contacts yet. Click + Add to create one.</td></tr>';
  attachEditHandlers();
}

function renderLeads(search) {
  const tbody = document.querySelector('#leads-table tbody');
  const filtered = state.leads.filter(l => 
    !search || 
    (l.name || '').toLowerCase().includes(search) || 
    (l.company || '').toLowerCase().includes(search)
  );
  tbody.innerHTML = filtered.map(l => `
    <tr>
      <td><strong>${escapeHtml(l.name)}</strong></td>
      <td>${escapeHtml(l.company || '-')}</td>
      <td>${escapeHtml(l.source || '-')}</td>
      <td><span class="status-badge status-${l.status}">${l.status}</span></td>
      <td>${l.value ? '$' + Number(l.value).toLocaleString() : '-'}</td>
      <td>
        <button class="btn-small btn-primary" onclick="convertLead('${l.id}')">Convert</button>
        <button class="btn-small btn-secondary edit-btn" data-type="leads" data-id="${l.id}">Edit</button>
        <button class="btn-small btn-danger" onclick="deleteItem('leads', '${l.id}')">Delete</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="6" style="text-align:center;padding:40px;color:#6b7280">No leads yet.</td></tr>';
  attachEditHandlers();
}

function renderDeals(search) {
  const stages = ['prospecting', 'proposal', 'negotiation', 'won', 'lost'];
  stages.forEach(stage => {
    const container = document.getElementById(`deals-${stage}`);
    const filtered = state.deals.filter(d => 
      d.stage === stage && 
      (!search || (d.title || '').toLowerCase().includes(search))
    );
    container.innerHTML = filtered.map(d => {
      const contact = state.contacts.find(c => c.id === d.contactId);
      return `
        <div class="deal-card edit-btn" data-type="deals" data-id="${d.id}">
          <h4>${escapeHtml(d.title)}</h4>
          <p>${contact ? escapeHtml(contact.name) : 'No contact'} • $${(d.value || 0).toLocaleString()}</p>
          ${d.expectedClose ? `<p>Close: ${d.expectedClose}</p>` : ''}
        </div>
      `;
    }).join('') || '<p style="color:#9ca3af;font-size:13px;text-align:center;padding:20px">No deals</p>';
  });
  attachEditHandlers();
}

function attachEditHandlers() {
  document.querySelectorAll('.edit-btn').forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const type = btn.dataset.type;
      const id = btn.dataset.id;
      const item = state[type].find(x => x.id === id);
      if (item) openModal(type, item);
    };
  });
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"');
}

window.openModal = openModal;
window.deleteItem = deleteItem;
window.convertLead = convertLead;
