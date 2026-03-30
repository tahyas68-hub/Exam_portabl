import express from 'express';
import Database from 'better-sqlite3';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Ensure uploads directory exists
const uploadsDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

const upload = multer({ dest: 'uploads/' });

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static('uploads'));

const db = new Database(':memory:');

db.exec(`CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT,
    password TEXT,
    role TEXT DEFAULT 'student'
)`);

db.exec(`CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT
)`);

db.exec(`CREATE TABLE questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT,
    question TEXT,
    options TEXT,
    answer TEXT,
    marks INTEGER
)`);

db.exec(`CREATE TABLE results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    score INTEGER
)`);

db.exec(`CREATE TABLE student_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    result_id INTEGER,
    question_id INTEGER,
    answer TEXT,
    is_correct BOOLEAN,
    FOREIGN KEY(result_id) REFERENCES results(id),
    FOREIGN KEY(question_id) REFERENCES questions(id)
)`);

// sample users
db.prepare(`INSERT INTO users (username,password,role) VALUES ('admin','admin123','admin')`).run();
db.prepare(`INSERT INTO users (username,password,role) VALUES ('student1','123','student')`).run();
db.prepare(`INSERT INTO users (username,password,role) VALUES ('student2','123','student')`).run();

// default settings
db.prepare(`INSERT INTO settings (key,value) VALUES ('exam_duration','60')`).run();
db.prepare(`INSERT INTO settings (key,value) VALUES ('exam_title','الامتحان النهائي')`).run();
db.prepare(`INSERT INTO settings (key,value) VALUES ('question_mark','2')`).run();
db.prepare(`INSERT INTO settings (key,value) VALUES ('total_marks','100')`).run();

// sample questions
const insertStmt = db.prepare(`INSERT INTO questions (type,question,options,answer,marks) VALUES (?,?,?,?,?)`);
for (let i = 1; i <= 50; i++) {
    if (i % 3 === 0) {
        insertStmt.run('mcq', `Sample Question ${i}: What is ${i} + ${i}?`, `${i},${i+1},${i*2},${i+2}`, `${i*2}`, 2);
    } else if (i % 3 === 1) {
        insertStmt.run('short', `Sample Question ${i}: What is the capital of country ${i}?`, '', `City ${i}`, 5);
    } else {
        insertStmt.run('blank', `Sample Question ${i}: ${i} * 10 = ?`, '', `${i*10}`, 3);
    }
}

let sessions: Record<string, { userId: number, role: string }> = {};

// Middleware to check admin role
const requireAdmin = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const sid = (req.query.sid || req.headers['x-session-id']) as string;
    if (!sid || !sessions[sid] || sessions[sid].role !== 'admin') {
        return res.status(403).json({ error: "Unauthorized" });
    }
    next();
};

// --- PUBLIC / STUDENT API ---

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    try {
        const user = db.prepare(`SELECT * FROM users WHERE username=? AND password=?`).get(username, password) as any;
        if (!user) {
            return res.status(401).json({ error: "Login failed" });
        }
        const sessionId = Math.random().toString(36).substring(2);
        sessions[sessionId] = { userId: user.id, role: user.role };
        res.json({ sessionId, role: user.role });
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

app.get('/api/settings', (req, res) => {
    try {
        const rows = db.prepare(`SELECT key, value FROM settings`).all() as any[];
        const settings = rows.reduce((acc, row) => ({ ...acc, [row.key]: row.value }), {});
        res.json(settings);
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

app.get('/api/exam', (req, res) => {
    const sid = req.query.sid as string;
    if (!sid || !sessions[sid]) {
        return res.status(401).json({ error: "Invalid session" });
    }
    try {
        const setting = db.prepare(`SELECT value FROM settings WHERE key='exam_duration'`).get() as any;
        const duration = parseInt(setting?.value || '60', 10);
        const questions = db.prepare(`SELECT id, type, question, options, marks FROM questions ORDER BY RANDOM() LIMIT 50`).all();
        res.json({ questions, duration });
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

app.post('/api/submit', upload.single('photo'), (req, res) => {
    const sid = req.query.sid as string;
    if (!sid || !sessions[sid]) {
        return res.status(401).json({ error: "Invalid session" });
    }
    const userId = sessions[sid].userId;
    let score = 0;
    let maxScore = 0;
    try {
        const questions = db.prepare(`SELECT * FROM questions`).all() as any[];
        questions.forEach(q => {
            const qKey = `q${q.id}`;
            if (req.body[qKey] !== undefined) {
                maxScore += q.marks;
                const ans = req.body[qKey];
                if (ans && ans.trim().toLowerCase() === q.answer.toLowerCase()) {
                    score += q.marks;
                }
            }
        });

        const totalMarksSetting = db.prepare(`SELECT value FROM settings WHERE key='total_marks'`).get() as any;
        let finalScore = score;
        if (totalMarksSetting && totalMarksSetting.value) {
            const totalMarks = parseFloat(totalMarksSetting.value);
            if (maxScore > 0) {
                finalScore = Math.round((score / maxScore) * totalMarks);
            }
        }

        const result = db.prepare(`INSERT INTO results (user_id,score) VALUES (?,?)`).run(userId, finalScore);
        const resultId = result.lastInsertRowid;

        const insertAnswerStmt = db.prepare(`INSERT INTO student_answers (result_id, question_id, answer, is_correct) VALUES (?, ?, ?, ?)`);
        questions.forEach(q => {
            const qKey = `q${q.id}`;
            if (req.body[qKey] !== undefined) {
                const ans = req.body[qKey];
                const isCorrect = ans && ans.trim().toLowerCase() === q.answer.toLowerCase() ? 1 : 0;
                insertAnswerStmt.run(resultId, q.id, ans, isCorrect);
            }
        });

        res.json({ score: finalScore });
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

// --- ADMIN API ---

app.post('/api/settings', requireAdmin, (req, res) => {
    const { exam_duration, exam_title, question_mark, total_marks } = req.body;
    try {
        if (exam_duration) db.prepare(`REPLACE INTO settings (key, value) VALUES ('exam_duration', ?)`).run(exam_duration.toString());
        if (exam_title) db.prepare(`REPLACE INTO settings (key, value) VALUES ('exam_title', ?)`).run(exam_title.toString());
        if (question_mark) {
            db.prepare(`REPLACE INTO settings (key, value) VALUES ('question_mark', ?)`).run(question_mark.toString());
            db.prepare(`UPDATE questions SET marks = ?`).run(parseInt(question_mark, 10));
        }
        if (total_marks) db.prepare(`REPLACE INTO settings (key, value) VALUES ('total_marks', ?)`).run(total_marks.toString());
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

app.get('/api/admin/users', requireAdmin, (req, res) => {
    try {
        const users = db.prepare(`SELECT id, username, role FROM users`).all();
        res.json({ users });
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

app.post('/api/admin/users', requireAdmin, (req, res) => {
    const { username, password, role } = req.body;
    try {
        db.prepare(`INSERT INTO users (username, password, role) VALUES (?, ?, ?)`).run(username, password, role || 'student');
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

app.delete('/api/admin/users/:id', requireAdmin, (req, res) => {
    try {
        db.prepare(`DELETE FROM users WHERE id = ?`).run(req.params.id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

app.get('/api/admin/questions', requireAdmin, (req, res) => {
    try {
        const questions = db.prepare(`SELECT * FROM questions`).all();
        res.json({ questions });
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

app.post('/api/admin/questions', requireAdmin, (req, res) => {
    const { type, question, options, answer, marks } = req.body;
    try {
        db.prepare(`INSERT INTO questions (type, question, options, answer, marks) VALUES (?, ?, ?, ?, ?)`).run(type, question, options || '', answer, marks);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

app.delete('/api/admin/questions/:id', requireAdmin, (req, res) => {
    try {
        db.prepare(`DELETE FROM questions WHERE id = ?`).run(req.params.id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

app.put('/api/admin/questions/:id', requireAdmin, (req, res) => {
    const { type, question, options, answer, marks } = req.body;
    try {
        db.prepare(`UPDATE questions SET type = ?, question = ?, options = ?, answer = ?, marks = ? WHERE id = ?`)
          .run(type, question, options || '', answer, marks, req.params.id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

app.get('/api/admin/results', requireAdmin, (req, res) => {
    try {
        const results = db.prepare(`
            SELECT r.id, r.score, u.username 
            FROM results r 
            JOIN users u ON r.user_id = u.id
            ORDER BY r.id DESC
        `).all();
        res.json({ results });
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

app.get('/api/admin/question-analysis', requireAdmin, (req, res) => {
    try {
        const questions = db.prepare(`SELECT id, question, answer FROM questions`).all() as any[];
        const analysis = questions.map(q => {
            const stats = db.prepare(`
                SELECT 
                    COUNT(*) as total_answers,
                    SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) as correct_count
                FROM student_answers 
                WHERE question_id = ?
            `).get(q.id) as any;

            const incorrectAnswers = db.prepare(`
                SELECT answer, COUNT(*) as count
                FROM student_answers
                WHERE question_id = ? AND is_correct = 0
                GROUP BY answer
                ORDER BY count DESC
                LIMIT 3
            `).all(q.id) as any[];

            const total = stats.total_answers || 0;
            const correct = stats.correct_count || 0;
            const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;

            return {
                id: q.id,
                question: q.question,
                correctAnswer: q.answer,
                totalAnswers: total,
                correctAnswers: correct,
                percentage,
                commonIncorrect: incorrectAnswers.map(ia => `${ia.answer} (${ia.count})`).join(', ')
            };
        });
        res.json({ analysis });
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

// Vite middleware setup
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
