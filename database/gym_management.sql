CREATE DATABASE IF NOT EXISTS gym_management;
USE gym_management;

CREATE TABLE IF NOT EXISTS members (
  member_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  phone VARCHAR(25),
  gender VARCHAR(20),
  membership_plan ENUM('Monthly','Quarterly','Yearly') NOT NULL DEFAULT 'Monthly',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status ENUM('Active','Expired') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS check_ins (
  checkin_id INT AUTO_INCREMENT PRIMARY KEY,
  member_id INT NOT NULL,
  checkin_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (member_id) REFERENCES members(member_id)
    ON DELETE CASCADE ON UPDATE CASCADE
);

INSERT IGNORE INTO members
(full_name,email,phone,gender,membership_plan,start_date,end_date,status)
VALUES
('Ayesha Rahman','ayesha@example.com','01710000001','Female','Monthly','2026-12-01','2026-12-31','Active'),
('Tanvir Hasan','tanvir@example.com','01710000002','Male','Quarterly','2026-10-01','2026-12-31','Active'),
('Nusrat Jahan','nusrat@example.com','01710000003','Female','Yearly','2026-01-01','2026-12-31','Active'),
('Sakib Ahmed','sakib@example.com','01710000004','Male','Monthly','2026-11-15','2026-12-14','Active'),
('Mim Akter','mim@example.com','01710000005','Female','Quarterly','2026-11-01','2027-01-31','Active'),
('Rahim Uddin','rahim@example.com','01710000006','Male','Monthly','2026-10-01','2026-10-31','Expired'),
('Jannat Islam','jannat@example.com','01710000007','Female','Yearly','2026-03-01','2027-02-28','Active'),
('Hasan Mahmud','hasan@example.com','01710000008','Male','Monthly','2026-12-05','2027-01-04','Active'),
('Sadia Karim','sadia@example.com','01710000009','Female','Quarterly','2026-09-01','2026-11-30','Expired'),
('Imran Hossain','imran@example.com','01710000010','Male','Monthly','2026-12-01','2026-12-31','Active');
