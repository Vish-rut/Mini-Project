-- ==========================================
-- BHARAT BANK DBMS PROJECT - SQL SCHEMA
-- ==========================================

-- 1. Database Creation
-- ------------------------------------------
CREATE DATABASE IF NOT EXISTS BharatBankDB;
USE BharatBankDB;

-- 2. Bank Staff Table (Authentication)
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS BankStaff (
    staff_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL, -- In real app, use bcrypt hash
    role ENUM('Admin', 'Staff') NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    status ENUM('Active', 'Inactive') DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert Default Admin (Password: admin123)
INSERT INTO BankStaff (username, password_hash, role, full_name) 
VALUES ('admin', 'admin123', 'Admin', 'System Administrator')
ON DUPLICATE KEY UPDATE username=username;

-- 3. Customers Table
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS Customers (
    customer_id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    phone_number VARCHAR(15) NOT NULL,
    pan_number VARCHAR(20) UNIQUE, -- Extended length for flexibility
    joined_date DATE DEFAULT (CURRENT_DATE)
);

-- Insert Sample Customers
INSERT INTO Customers (first_name, last_name, email, phone_number, pan_number) VALUES 
('Aarav', 'Patel', 'aarav@example.in', '9876543210', 'ABCDE1234F'),
('Vihaan', 'Singh', 'vihaan@tech.in', '9988776655', 'FGHIJ5678K'),
('Diya', 'Sharma', 'diya@web.in', '9123456789', 'LMNOP9012Q')
ON DUPLICATE KEY UPDATE email=email;

-- 4. Accounts Table
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS Accounts (
    account_id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT,
    account_type VARCHAR(20),
    balance DECIMAL(15, 2) DEFAULT 0.00,
    status VARCHAR(20) DEFAULT 'Active',
    branch_name VARCHAR(50) DEFAULT 'Mumbai Main',
    ifsc_code VARCHAR(20) DEFAULT 'BHRT000101',
    opened_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES Customers(customer_id) ON DELETE CASCADE
);

-- Insert Sample Accounts
INSERT INTO Accounts (customer_id, account_type, balance) VALUES 
(1, 'Savings', 125000.00),
(1, 'Current', 15000.00),
(2, 'Business', 540000.00),
(3, 'Savings', 5000.00);

-- 5. Beneficiaries Table
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS Beneficiaries (
    beneficiary_id INT AUTO_INCREMENT PRIMARY KEY,
    beneficiary_name VARCHAR(100) NOT NULL,
    bank_name VARCHAR(50) NOT NULL,
    account_number VARCHAR(20) NOT NULL,
    ifsc_code VARCHAR(20) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert Sample Beneficiaries
INSERT INTO Beneficiaries (beneficiary_name, bank_name, account_number, ifsc_code) VALUES 
('Landlord (Ramesh)', 'HDFC Bank', '50100023456', 'HDFC0001234'),
('Cloud Services Pvt Ltd', 'ICICI Bank', '00230500456', 'ICIC0000023');

-- 6. Loans Table
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS Loans (
    loan_id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT,
    loan_type ENUM('Home', 'Personal', 'Car', 'Business', 'Education') NOT NULL,
    loan_amount DECIMAL(15, 2) NOT NULL,
    interest_rate DECIMAL(5, 2) NOT NULL,
    duration_months INT NOT NULL,
    start_date DATE DEFAULT (CURRENT_DATE),
    status ENUM('Pending', 'Approved', 'Rejected', 'Paid') DEFAULT 'Pending',
    FOREIGN KEY (customer_id) REFERENCES Customers(customer_id) ON DELETE CASCADE
);

-- Insert Sample Loans
INSERT INTO Loans (customer_id, loan_type, loan_amount, interest_rate, duration_months, status)
VALUES 
(1, 'Home', 5000000.00, 8.5, 240, 'Approved'),
(2, 'Car', 1200000.00, 9.0, 60, 'Pending');

-- 7. Transactions Table
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS Transactions (
    transaction_id INT AUTO_INCREMENT PRIMARY KEY,
    account_id INT,
    type VARCHAR(20),
    amount DECIMAL(15, 2),
    description VARCHAR(100),
    transaction_date DATE DEFAULT (CURRENT_DATE),
    ref_no VARCHAR(50),
    FOREIGN KEY (account_id) REFERENCES Accounts(account_id) ON DELETE CASCADE
);

-- Insert Sample Transactions (Ensure Account ID 1 exists first)
-- Using INSERT IGNORE to avoid errors if re-running
INSERT IGNORE INTO Transactions (account_id, type, amount, description, ref_no, transaction_date) VALUES
(1, 'Deposit', 50000.00, 'Cash Deposit', 'CSH882910', '2023-10-01'),
(1, 'Transfer', 12000.00, 'Vendor Payment', 'NFT992831', '2023-10-02');

-- ==========================================
-- END OF SCHEMA
-- ==========================================