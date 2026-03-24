<div align="center">

# 🎓 CampusFlow
### The Hyper-Local, Context-Aware Knowledge Engine

![Version](https://img.shields.io/badge/version-1.0.0-blue?style=for-the-badge)
![Status](https://img.shields.io/badge/status-MVP%20Ready-green?style=for-the-badge)
![License](https://img.shields.io/badge/license-MIT-lightgrey?style=for-the-badge)

**[View Demo](#) • [Documentation](#) • [Report Bug](#)**

</div>

---

## 🚀 The Elevator Pitch
**Generic Q&A platforms like Stack Overflow fail in academic environments.** They lack context about specific curriculums, campus infrastructure, and local coding standards.

**CampusFlow** bridges this gap. It is a "Walled Garden" Q&A platform designed specifically for [Your College Name]. It connects confused students with experienced seniors and validating faculty, creating a centralized, gamified, and role-based knowledge repository.

---

## 💎 The "X-Factor": Uniqueness & Innovation
> *Why this project stands out from standard CRUD applications.*

| Feature | Standard App | 🎓 CampusFlow |
| :--- | :--- | :--- |
| **User Roles** | Single Admin/User | **Dual-Role Ecosystem:** Separate, distinct flows for Faculty (Verification) and Students (Learning). |
| **Content** | Static Text | **Dynamic Execution:** Integrated **Compiler API** lets users run code inside the browser. |
| **Engagement** | Boring Lists | **Gamification Engine:** Reputation points, Badges (e.g., "Bug Hunter"), and Leaderboards. |
| **Insights** | None | **Curriculum Analytics:** Data visualization showing professors *exactly* where students are struggling. |

---

## 🌟 Key Features

### 👨‍🎓 Student Module (The Learning Hub)
* **📍 Context-Aware Tagging:** Questions are tagged by **Course ID** (e.g., `CS101`, `MAT202`) rather than just "Java" or "Math," ensuring relevance.
* **🕵️ Anonymous "Safe Mode":** A toggle allowing shy students to ask basic questions without revealing their identity to peers (visible only to admins).
* **💻 In-Browser Compiler:** Integrated **Judge0 API** allows students to write, compile, and debug code snippets without leaving the platform.
* **🏆 Reputation System:** Earn points for accepted answers. Unlock tiers: *Novice* → *Contributor* → *Mentor*.

### 👩‍🏫 Faculty Module (The Authority Hub)
* **✅ The "Green Check" of Truth:** Faculty can "Verify" an answer, pinning it to the top and overriding student votes.
* **📊 Visual Analytics Dashboard:** Powered by **Chart.js**, this dashboard visualizes:
    * *Top Confusing Topics* (e.g., "50% of queries this week are about Recursion").
    * *Top Student Contributors*.
* **📝 Exam Mode:** Faculty can flag threads as "Exam Critical," automatically generating a revision playlist for students.

---

## 🛠️ Tech Stack & Architecture

### Backend Core
* **Runtime:** Node.js (v18+)
* **Framework:** Express.js (RESTful API Architecture)
* **Authentication:** JWT (JSON Web Tokens) + Bcrypt for password hashing.
* **Authorization:** Middleware for Role-Based Access Control (RBAC).

### Database (The Backbone)
* **System:** SQL (MySQL / PostgreSQL)
* **Why SQL?** To handle complex relational data (Users ↔ Answers ↔ Votes ↔ Badges) and ensure ACID compliance for reputation transactions.

### Frontend Interface
* **Languages:** HTML5, CSS3 (CSS Grid/Flexbox), Vanilla JavaScript (ES6+).
* **Libraries:**
    * `Chart.js` (For Analytics)
    * `Prism.js` (For Syntax Highlighting)
    * `Axios/Fetch` (For API calls)

### 🔌 External APIs
1.  **Code Execution:** [Judge0 API](https://judge0.com/) (Compiles code in real-time).
2.  **Avatar Generation:** [DiceBear API](https://www.dicebear.com/) (Unique identicons for users).

---

## 🗄️ Database Schema Snapshot

```sql
-- Users Table with Role Separation
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(255) UNIQUE,
    role ENUM('student', 'faculty') DEFAULT 'student',
    reputation_score INT DEFAULT 0
);

-- Questions Linked to Specific Courses
CREATE TABLE questions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    course_code VARCHAR(50), -- e.g., CS101
    title VARCHAR(255),
    is_anonymous BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Faculty Verification Logic
CREATE TABLE answers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    question_id INT,
    user_id INT,
    body TEXT,
    is_faculty_verified BOOLEAN DEFAULT FALSE, -- The "Green Check"
    FOREIGN KEY (question_id) REFERENCES questions(id)
);
