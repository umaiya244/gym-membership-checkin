require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const session = require('express-session');
const pool = require('./src/db');

const app = express();
app.set('trust proxy', 1); // Railway HTTPS প্রোক্সিতে সেশন কুকি ঠিক রাখার জন্য জরুরি
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// সেশন কনফিগারেশন
app.use(session({
  secret: process.env.SESSION_SECRET || 'fitzone-super-secret-key-2026',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 24 * 60 * 60 * 1000, // ২৪ ঘণ্টা লগইন থাকবে
    httpOnly: true
  }
}));

// এডমিন লগইন চেক করার মিডলওয়্যার
function requireAdmin(req, res, next) {
  if (req.session && req.session.isAdmin) {
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized! দয়া করে আগে এডমিন লগইন করুন।' });
}

// লগইন স্ট্যাটাস চেক API
app.get('/api/auth/status', (req, res) => {
  res.json({ isAdmin: !!(req.session && req.session.isAdmin) });
});

// এডমিন লগইন API
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const adminUser = process.env.ADMIN_USER || 'admin';
  const adminPass = process.env.ADMIN_PASS || 'admin123';

  if (username === adminUser && password === adminPass) {
    req.session.isAdmin = true;
    return res.json({ success: true, message: 'Login successful!' });
  }
  return res.status(401).json({ success: false, error: 'ভুল ইউজারনেম বা পাসওয়ার্ড!' });
});

// এডমিন লগআউট API
app.post('/api/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ success: true });
  });
});

// ড্যাশবোর্ড ডাটা (সুরক্ষিত ও বাংলাদেশ টাইমজোন অনুযায়ী)
app.get('/api/dashboard', requireAdmin, async (req, res) => {
  try {
    const [[members]] = await pool.query(
      `SELECT COUNT(*) AS total, 
       SUM(status='Active' AND end_date >= DATE(CONVERT_TZ(NOW(), '+00:00', '+06:00'))) AS active, 
       SUM(status='Expired' OR end_date < DATE(CONVERT_TZ(NOW(), '+00:00', '+06:00'))) AS expired 
       FROM members`
    );
    const [[today]] = await pool.query(
      `SELECT COUNT(*) AS total FROM check_ins 
       WHERE DATE(CONVERT_TZ(checkin_time, '+00:00', '+06:00')) = DATE(CONVERT_TZ(NOW(), '+00:00', '+06:00'))`
    );
    res.json({
      totalMembers: members.total || 0,
      activeMembers: members.active || 0,
      expiredMembers: members.expired || 0,
      todayCheckins: today.total || 0
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// মেম্বার লিস্ট (সুরক্ষিত)
app.get('/api/members', requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT member_id, full_name, email, phone, gender, membership_plan,
       DATE_FORMAT(start_date,'%Y-%m-%d') start_date,
       DATE_FORMAT(end_date,'%Y-%m-%d') end_date,
       CASE WHEN end_date < DATE(CONVERT_TZ(NOW(), '+00:00', '+06:00')) THEN 'Expired' ELSE status END AS status
       FROM members ORDER BY member_id DESC`
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// নতুন মেম্বার যোগ করা (সুরক্ষিত)
app.post('/api/members', requireAdmin, async (req, res) => {
  try {
    const { full_name, email, phone, gender, membership_plan, start_date, end_date } = req.body;
    if (!full_name || !email || !membership_plan || !start_date || !end_date)
      return res.status(400).json({ error: 'Name, email, plan, start date and end date are required.' });
    if (new Date(end_date) < new Date(start_date))
      return res.status(400).json({ error: 'End date must be on or after start date.' });
    const status = new Date(end_date) < new Date().setHours(0, 0, 0, 0) ? 'Expired' : 'Active';
    const [result] = await pool.query(
      `INSERT INTO members (full_name,email,phone,gender,membership_plan,start_date,end_date,status)
       VALUES (?,?,?,?,?,?,?,?)`,
      [full_name, email, phone || null, gender || null, membership_plan, start_date, end_date, status]
    );
    res.status(201).json({ message: 'Member added successfully.', member_id: result.insertId });
  } catch (e) {
    res.status(e.code === 'ER_DUP_ENTRY' ? 409 : 500).json({
      error: e.code === 'ER_DUP_ENTRY' ? 'This email is already registered.' : e.message
    });
  }
});

// মেম্বার ডিলিট করা (সুরক্ষিত)
app.delete('/api/members/:id', requireAdmin, async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM members WHERE member_id=?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Member not found.' });
    res.json({ message: 'Member deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// চেক-ইন রেকর্ড করা (সুরক্ষিত)
app.post('/api/checkins', requireAdmin, async (req, res) => {
  try {
    const memberId = Number(req.body.member_id);
    if (!memberId) return res.status(400).json({ error: 'Select a member first.' });
    const [members] = await pool.query(
      `SELECT member_id, full_name FROM members 
       WHERE member_id=? AND status='Active' AND end_date >= DATE(CONVERT_TZ(NOW(), '+00:00', '+06:00'))`,
      [memberId]
    );
    if (!members.length) return res.status(400).json({ error: 'Membership is expired or member does not exist.' });
    const [result] = await pool.query('INSERT INTO check_ins (member_id) VALUES (?)', [memberId]);
    res.status(201).json({ message: `Check-in recorded for ${members[0].full_name}.`, checkin_id: result.insertId });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// চেক-ইন হিস্ট্রি দেখা (বাংলাদেশ টাইমজোন +06:00 সহ)
app.get('/api/checkins', requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT c.checkin_id, m.full_name, m.member_id,
       DATE_FORMAT(CONVERT_TZ(c.checkin_time, '+00:00', '+06:00'), '%Y-%m-%d %h:%i %p') AS checkin_time
       FROM check_ins c JOIN members m ON c.member_id=m.member_id
       ORDER BY c.checkin_time DESC LIMIT 20`
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Gym app running at http://localhost:${PORT}`));
