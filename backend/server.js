const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const db = require('./db');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// --- 1. AUTHENTICATION ---
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    const sql = "SELECT * FROM BankStaff WHERE username = ? AND password_hash = ?";
    db.query(sql, [username, password], (err, result) => {
        if(err) return res.status(500).json({error: err.sqlMessage});
        if(result.length > 0) res.json({ success: true, user: result[0] });
        else res.json({ success: false, message: "Invalid Credentials" });
    });
});

// --- 2. DASHBOARD STATISTICS ---
app.get('/api/stats', (req, res) => {
    const q1 = "SELECT COUNT(*) as totalCustomers FROM Customers";
    const q2 = "SELECT SUM(balance) as totalAUM FROM Accounts";
    const q3 = "SELECT COUNT(*) as totalTxns FROM Transactions";
    db.query(q1, (err, r1) => {
        db.query(q2, (err, r2) => {
            db.query(q3, (err, r3) => {
                if(err) return res.status(500).json(err);
                res.json({ 
                    customers: r1[0].totalCustomers, 
                    aum: r2[0].totalAUM || 0, 
                    volume: r3[0].totalTxns 
                });
            });
        });
    });
});

// --- 3. CUSTOMERS MANAGEMENT ---
app.get('/api/customers', (req, res) => {
    db.query("SELECT * FROM Customers", (err, result) => {
        if(err) return res.status(500).json(err);
        res.json(result);
    });
});

app.post('/api/customers', (req, res) => {
    const { firstName, lastName, email, phone, pan } = req.body;
    const sql = "INSERT INTO Customers (first_name, last_name, email, phone_number, pan_number) VALUES (?,?,?,?,?)";
    db.query(sql, [firstName, lastName, email, phone, pan], (err, result) => {
        if(err) return res.status(500).json({sqlMessage: err.sqlMessage});
        res.json({ success: true, id: result.insertId });
    });
});

app.delete('/api/customers/:id', (req, res) => {
    const id = req.params.id;
    // cascading delete in DB handles accounts/loans, but we need to be sure
    db.query("DELETE FROM Customers WHERE customer_id = ?", [id], (err, result) => {
        if(err) {
            console.error("Delete Customer Error:", err);
            return res.status(500).json({sqlMessage: err.sqlMessage || "Database Error"});
        }
        res.json({ success: true, message: "Customer deleted" });
    });
});

// --- 4. ACCOUNTS MANAGEMENT ---

app.get('/api/transactions', (req, res) => {
    // Get last 5 transactions, newest first
    const sql = `
        SELECT t.*, a.account_type 
        FROM Transactions t 
        JOIN Accounts a ON t.account_id = a.account_id 
        ORDER BY t.transaction_date DESC, t.transaction_id DESC 
        LIMIT 5
    `;
    db.query(sql, (err, result) => {
        if(err) return res.status(500).json(err);
        res.json(result);
    });
});

app.get('/api/accounts', (req, res) => {
    const sql = `SELECT a.*, c.first_name, c.last_name FROM Accounts a JOIN Customers c ON a.customer_id = c.customer_id`;
    db.query(sql, (err, result) => {
        if(err) return res.status(500).json(err);
        res.json(result);
    });
});

app.post('/api/accounts', (req, res) => {
    const { customerId, type, balance, branch, ifsc } = req.body;
    const sql = "INSERT INTO Accounts (customer_id, account_type, balance, branch_name, ifsc_code) VALUES (?, ?, ?, ?, ?)";
    db.query(sql, [customerId, type, balance, branch, ifsc], (err, result) => {
        if(err) return res.status(500).json({sqlMessage: err.sqlMessage});
        res.json({ success: true });
    });
});

app.delete('/api/accounts/:id', (req, res) => {
    const id = req.params.id;
    db.query("DELETE FROM Accounts WHERE account_id = ?", [id], (err, result) => {
        if(err) {
            console.error("Delete Account Error:", err);
            // Check for foreign key constraint failure
            if (err.code === 'ER_ROW_IS_REFERENCED_2') {
                return res.status(400).json({
                    sqlMessage: "Cannot delete account: It has linked transactions. Please clear transactions first or update DB schema."
                });
            }
            return res.status(500).json({sqlMessage: err.sqlMessage});
        }
        res.json({ success: true, message: "Account deleted" });
    });
});

// --- 5. BENEFICIARIES MANAGEMENT ---
app.get('/api/beneficiaries', (req, res) => {
    db.query("SELECT * FROM Beneficiaries", (err, result) => {
        if(err) return res.status(500).json(err);
        res.json(result);
    });
});

app.post('/api/beneficiaries', (req, res) => {
    const { name, bank, accNo, ifsc } = req.body;
    const sql = "INSERT INTO Beneficiaries (beneficiary_name, bank_name, account_number, ifsc_code) VALUES (?, ?, ?, ?)";
    db.query(sql, [name, bank, accNo, ifsc], (err, result) => {
        if(err) return res.status(500).json({sqlMessage: err.sqlMessage});
        res.json({ success: true, id: result.insertId });
    });
});

app.delete('/api/beneficiaries/:id', (req, res) => {
    db.query("DELETE FROM Beneficiaries WHERE beneficiary_id = ?", [req.params.id], (err, result) => {
        if(err) return res.status(500).json({sqlMessage: err.sqlMessage});
        res.json({ success: true });
    });
});

// --- 6. STAFF MANAGEMENT ---
app.get('/api/staff', (req, res) => {
    db.query("SELECT * FROM BankStaff", (err, result) => {
        if(err) return res.status(500).json(err);
        res.json(result);
    });
});

app.post('/api/staff', (req, res) => {
    const { fullName, username, password, role } = req.body;
    const sql = "INSERT INTO BankStaff (full_name, username, password_hash, role) VALUES (?, ?, ?, ?)";
    db.query(sql, [fullName, username, password, role], (err, result) => {
        if(err) return res.status(500).json({sqlMessage: err.sqlMessage});
        res.json({ success: true });
    });
});

app.delete('/api/staff/:id', (req, res) => {
    db.query("DELETE FROM BankStaff WHERE staff_id = ?", [req.params.id], (err, result) => {
        if(err) return res.status(500).json({sqlMessage: err.sqlMessage});
        res.json({ success: true });
    });
});

// --- 7. LOANS MANAGEMENT (NEW) ---
// This was missing in your previous server code!
app.get('/api/loans', (req, res) => {
    const sql = `SELECT l.*, c.first_name, c.last_name 
                 FROM Loans l 
                 JOIN Customers c ON l.customer_id = c.customer_id 
                 ORDER BY l.loan_id DESC`;
    db.query(sql, (err, result) => {
        if(err) return res.status(500).json(err);
        res.json(result);
    });
});

app.post('/api/loans', (req, res) => {
    const { customerId, type, amount, rate, duration } = req.body;
    const sql = "INSERT INTO Loans (customer_id, loan_type, loan_amount, interest_rate, duration_months, status) VALUES (?, ?, ?, ?, ?, 'Pending')";
    db.query(sql, [customerId, type, amount, rate, duration], (err, result) => {
        if(err) return res.status(500).json({sqlMessage: err.sqlMessage});
        res.json({ success: true });
    });
});

app.delete('/api/loans/:id', (req, res) => {
    db.query("DELETE FROM Loans WHERE loan_id = ?", [req.params.id], (err, result) => {
        if(err) return res.status(500).json({sqlMessage: err.sqlMessage});
        res.json({ success: true });
    });
});

// --- 8. FUND TRANSFERS (ACID TRANSACTION) ---
app.post('/api/transfer', async (req, res) => {
    const { sourceAccountId, beneficiaryId, amount, description } = req.body;
    const promiseDb = db.promise();
    try {
        await promiseDb.beginTransaction();
        const [source] = await promiseDb.query("SELECT balance FROM Accounts WHERE account_id = ?", [sourceAccountId]);
        if (source.length === 0 || source[0].balance < amount) throw new Error("Insufficient Funds");
        
        await promiseDb.query("UPDATE Accounts SET balance = balance - ? WHERE account_id = ?", [amount, sourceAccountId]);
        
        const refNo = 'TXN' + Math.floor(Math.random() * 100000000);
        await promiseDb.query("INSERT INTO Transactions (account_id, type, amount, description, ref_no) VALUES (?, 'Transfer', ?, ?, ?)", [sourceAccountId, amount, description, refNo]);
        
        await promiseDb.commit();
        res.json({ success: true, message: "Transfer Successful!", ref: refNo });
    } catch (error) {
        await promiseDb.rollback();
        res.status(400).json({ success: false, message: error.message });
    }
});

const PORT = 5001;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));