require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const pool = require('./src/db');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/dashboard', async (req, res) => {
  try {
    const [[members]] = await pool.query(
      "SELECT COUNT(*) AS total, SUM(status='Active' AND end_date >= CURDATE()) AS active, SUM(status='Expired' OR end_date < CURDATE()) AS expired FROM members"
    );
    const [[today]] = await pool.query(
      "SELECT COUNT(*) AS total FROM check_ins WHERE DATE(checkin_time)=CURDATE()"
    );
    res.json({ totalMembers: members.total || 0, activeMembers: members.active || 0,
      expiredMembers: members.expired || 0, todayCheckins: today.total || 0 });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/members', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT member_id, full_name, email, phone, gender, membership_plan,
       DATE_FORMAT(start_date,'%Y-%m-%d') start_date,
       DATE_FORMAT(end_date,'%Y-%m-%d') end_date,
       CASE WHEN end_date < CURDATE() THEN 'Expired' ELSE status END AS status
       FROM members ORDER BY member_id DESC`
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/members', async (req, res) => {
  try {
    const { full_name, email, phone, gender, membership_plan, start_date, end_date } = req.body;
    if (!full_name || !email || !membership_plan || !start_date || !end_date)
      return res.status(400).json({ error: 'Name, email, plan, start date and end date are required.' });
    if (new Date(end_date) < new Date(start_date))
      return res.status(400).json({ error: 'End date must be on or after start date.' });
    const status = new Date(end_date) < new Date().setHours(0,0,0,0) ? 'Expired' : 'Active';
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

app.delete('/api/members/:id', async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM members WHERE member_id=?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Member not found.' });
    res.json({ message: 'Member deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/checkins', async (req, res) => {
  try {
    const memberId = Number(req.body.member_id);
    if (!memberId) return res.status(400).json({ error: 'Select a member first.' });
    const [members] = await pool.query(
      "SELECT member_id, full_name FROM members WHERE member_id=? AND status='Active' AND end_date >= CURDATE()",
      [memberId]
    );
    if (!members.length) return res.status(400).json({ error: 'Membership is expired or member does not exist.' });
    const [result] = await pool.query('INSERT INTO check_ins (member_id) VALUES (?)', [memberId]);
    res.status(201).json({ message: `Check-in recorded for ${members[0].full_name}.`, checkin_id: result.insertId });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/checkins', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT c.checkin_id, m.full_name, m.member_id,
       DATE_FORMAT(c.checkin_time,'%Y-%m-%d %h:%i %p') AS checkin_time
       FROM check_ins c JOIN members m ON c.member_id=m.member_id
       ORDER BY c.checkin_time DESC LIMIT 20`
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Gym app running at http://localhost:${PORT}`));
