let members = [];
const $ = id => document.getElementById(id);

async function api(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...options
  });
  const data = await response.json();
  if (response.status === 401 && url !== '/api/login') {
    $('loginOverlay').classList.add('show');
    throw new Error(data.error || 'Please log in first.');
  }
  if (!response.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

function showMessage(id, text, error = false) {
  const el = $(id);
  el.textContent = text;
  el.className = 'message' + (error ? ' error' : '');
}

// লগইন চেক ও ফর্ম হ্যান্ডলার
async function checkAuth() {
  try {
    const res = await fetch('/api/auth/status', { credentials: 'same-origin' });
    const data = await res.json();
    if (data.isAdmin) {
      $('loginOverlay').classList.remove('show');
      refreshAll();
    } else {
      $('loginOverlay').classList.add('show');
    }
  } catch (e) {
    $('loginOverlay').classList.add('show');
  }
}

$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const username = $('loginUser').value.trim();
  const password = $('loginPass').value;
  try {
    await api('/api/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    $('loginForm').reset();
    $('loginMessage').textContent = '';
    $('loginOverlay').classList.remove('show');
    await refreshAll();
  } catch (err) {
    showMessage('loginMessage', err.message, true);
  }
});

async function logout() {
  try {
    await api('/api/logout', { method: 'POST' });
    $('loginOverlay').classList.add('show');
  } catch (e) {
    alert(e.message);
  }
}

async function loadDashboard() {
  try {
    const d = await api('/api/dashboard');
    $('totalMembers').textContent = d.totalMembers;
    $('activeMembers').textContent = d.activeMembers;
    $('expiredMembers').textContent = d.expiredMembers;
    $('todayCheckins').textContent = d.todayCheckins;
  } catch (e) { console.error(e); }
}

async function loadMembers() {
  try {
    members = await api('/api/members');
    renderMembers();
    fillMemberSelect();
  } catch (e) { console.error(e); }
}

function renderMembers() {
  const q = $('search').value.toLowerCase();
  const list = members.filter(m => m.full_name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q));
  $('memberCount').textContent = `${list.length} members`;
  $('membersBody').innerHTML = list.map(m => `<tr>
    <td><span class="member-name">${escapeHtml(m.full_name)}</span><span class="sub">${escapeHtml(m.email)}</span></td>
    <td>${escapeHtml(m.phone || '—')}</td><td>${m.membership_plan}</td><td>${m.start_date}</td><td>${m.end_date}</td>
    <td><span class="status ${m.status === 'Active' ? 'active-status' : 'expired-status'}">${m.status}</span></td>
    <td><button class="delete" onclick="deleteMember(${m.member_id})">Delete</button></td></tr>`).join('') || '<tr><td colspan="7">No members found.</td></tr>';
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fillMemberSelect() {
  const valid = members.filter(m => m.status === 'Active');
  $('checkinMember').innerHTML = '<option value="">Select a member</option>' + valid.map(m => `<option value="${m.member_id}">${escapeHtml(m.full_name)} — #${m.member_id}</option>`).join('');
}

function openMemberForm() { $('memberForm').reset(); $('formMessage').textContent = ''; $('modal').classList.add('show'); }
function closeMemberForm() { $('modal').classList.remove('show'); }

$('memberForm').addEventListener('submit', async e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target).entries());
  try {
    await api('/api/members', { method: 'POST', body: JSON.stringify(data) });
    showMessage('formMessage', 'Member added successfully.');
    await refreshAll();
    setTimeout(closeMemberForm, 700);
  } catch (err) {
    showMessage('formMessage', err.message, true);
  }
});

async function deleteMember(id) {
  if (!confirm('Delete this member and their check-in history?')) return;
  try { await api('/api/members/' + id, { method: 'DELETE' }); await refreshAll(); }
  catch (e) { alert(e.message); }
}

async function checkIn() {
  const member_id = $('checkinMember').value;
  try {
    const result = await api('/api/checkins', { method: 'POST', body: JSON.stringify({ member_id }) });
    showMessage('checkMessage', result.message);
    await refreshAll();
  } catch (e) {
    showMessage('checkMessage', e.message, true);
  }
}

async function loadCheckins() {
  try {
    const rows = await api('/api/checkins');
    $('checkinList').innerHTML = rows.map(r => `<div class="check-item"><div><strong>${escapeHtml(r.full_name)}</strong><small>Member #${r.member_id}</small></div><time>${r.checkin_time}</time></div>`).join('') || '<p class="muted">No check-ins yet.</p>';
  } catch (e) { $('checkinList').textContent = e.message; }
}

async function refreshAll() {
  await Promise.all([loadDashboard(), loadMembers(), loadCheckins()]);
}

checkAuth();
