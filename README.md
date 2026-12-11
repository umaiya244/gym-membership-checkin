# FitZone — Gym Membership & Check-in System

A beginner-friendly full-stack project using HTML, CSS, JavaScript, Node.js, Express, and MySQL.

## Features
- Dashboard: total, active, expired members, today's check-ins
- Member registration and member list
- Search members by name/email
- Delete members
- Membership plans: Monthly, Quarterly, Yearly
- Check-in only when membership is valid
- Recent check-in history
- 10 sample members included in the SQL file

## Requirements
- Node.js and npm
- MySQL Server and MySQL Workbench

## Setup

### 1. Create the database
1. Open MySQL Workbench and connect to your local MySQL server.
2. Open `database/gym_management.sql`.
3. Execute the whole script (lightning icon).
4. Confirm with:
   ```sql
   USE gym_management;
   SELECT * FROM members;
   ```

### 2. Configure backend
1. Open this project folder in VS Code.
2. Copy `.env.example` and rename the copy to `.env`.
3. Open `.env` and enter your MySQL password:
   ```env
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=YOUR_MYSQL_PASSWORD
   DB_NAME=gym_management
   PORT=5000
   ```
   If your MySQL root account has no password, leave `DB_PASSWORD=` blank.

### 3. Install packages
Open VS Code terminal in the project folder and run:
```bash
npm install
```

### 4. Start the website
```bash
npm start
```
Open this address in your browser:
http://localhost:5000

Keep the terminal running while you use the website.

## Project structure
```text
gym-membership-checkin/
├── database/
│   └── gym_management.sql
├── public/
│   ├── app.js
│   ├── index.html
│   └── style.css
├── src/
│   └── db.js
├── .env.example
├── package.json
├── server.js
└── README.md
```

## Important
- Do not upload your `.env` file publicly; it contains your database password.
- Sample membership dates are set around December 2026. You can edit them in MySQL if you want different demo dates.
- This is a local learning/demo project. Add authentication and stronger validation before using it for a real gym.
