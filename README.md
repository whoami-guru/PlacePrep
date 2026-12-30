# PlacePrep – Placement Learning and Career Preparation System

A web-based learning and placement preparation platform for college students. PlacePrep helps students choose a career path, assess their current skills, identify skill gaps, follow a learning plan, practise, and monitor placement readiness. Administrators manage students, learning content, questions, materials, interviews, and reports.

## 1. Technology stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| UI framework | Bootstrap 5 and Bootstrap Icons (bundled locally) |
| Charts | Chart.js (bundled locally) |
| Backend | PHP 8+ |
| Database | MySQL 8+ or compatible MariaDB |
| Database access | PHP PDO with the MySQL driver |
| Web server (recommended) | Apache through XAMPP, WAMP, or LAMP |

**This project does not require Node.js, npm, React, TypeScript, or Vite.** The frontend assets are served directly and PHP handles the API requests.

## 2. Main modules

### Module 1 – Skill Assessment and Gap Analysis

- Student registration, login, and profile information.
- One career selection per student.
- Subject selection (maximum six subjects).
- Initial skill assessment and saved assessment results.
- Strength and weakness identification using proficiency levels.
- Skill-gap information against subject benchmarks.

### Module 2 – Personalized Learning and Practice

- Learning plans based on the student's selected career and subjects.
- Subject, topic, and lesson content.
- PDF notes and external video/resource links where provided.
- Quizzes, practice questions, and assignments.
- Study-material uploads by students and administrators.
- Student upload approval workflow and lesson progress tracking.

### Module 3 – Placement Preparation and Performance Analytics

- Technical, aptitude, logical-reasoning, and mock tests.
- Test attempts, scores, and performance history.
- Mock-interview requests and interview feedback.
- Performance and placement-readiness information.

### Module 4 – Administration and Content Management

- Separate administrator console.
- Student listing and account status management.
- Career and subject management.
- Assessment/practice question bank management.
- Study-material review, approval, rejection, and deletion.
- Mock-interview review and feedback.
- Reports and performance monitoring.

## 3. Application flow and roles

1. Open the project URL. The root `index.php` redirects to the login/registration page at `public/index.html`.
2. A new student creates an account using the student registration option.
3. Existing students sign in using the student login option.
4. Administrators use the separate administrator sign-in option. If no administrator has been configured, the first-run setup flow is shown.
5. After successful authentication, students are sent to `public/student.html` and administrators to `public/admin.html`.
6. PHP session authentication and role checks protect API operations and dashboard access.

### Study-material visibility

- Students and administrators can submit study materials.
- Student submissions are marked **pending** and are not made available to other students until an administrator approves them.
- Administrators can approve or reject pending submissions and may add a review note.
- Approved materials become available through the materials library according to the application's access rules.

## 4. Project folder structure

```text
placeprep/
├── index.php                         # Root entry point; redirects to login page
├── .htaccess                         # Apache directory, access, and file-protection rules
├── .env.example                      # Example database environment configuration
├── .gitignore                        # Ignores local secrets and generated files
│
├── database/
│   ├── schema.sql                    # Creates database and application tables
│   └── seed.sql                      # Sample careers, subjects, content, questions, and demo data
│
├── php/
│   ├── .htaccess                     # Protects PHP configuration and sensitive files
│   ├── config/
│   │   ├── database.php              # PDO connection, .env loading, shared helpers
│   │   └── auth.php                  # Session authentication, role guards, upload helpers
│   └── api/
│       ├── auth.php                  # Registration, login, logout, session, admin setup
│       ├── careers.php               # Career and subject selection
│       ├── assessments.php           # Initial assessment, results, and gap analysis
│       ├── learning.php              # Learning plans, lessons, and progress
│       ├── practice.php              # Quizzes, practice, and assignments
│       ├── materials.php             # Study-material listing and upload workflow
│       ├── placement.php             # Placement tests, mock interviews, and analytics
│       └── admin.php                 # Admin dashboard, management, approvals, and reports
│
├── public/
│   ├── index.html                    # Login, student registration, admin setup/sign-in
│   ├── student.html                  # Student dashboard (Modules 1–3)
│   ├── admin.html                    # Administrator dashboard (Module 4)
│   ├── assets/
│   │   ├── css/
│   │   │   └── styles.css            # Application styles
│   │   ├── js/
│   │   │   ├── api.js                # Shared API, formatting, and UI helpers
│   │   │   ├── auth.js               # Login and registration page behavior
│   │   │   ├── student.js            # Student dashboard behavior
│   │   │   └── admin.js              # Admin dashboard behavior
│   │   └── img/
│   │       └── login_campus.jpg      # Login page image
│   └── vendor/
│       ├── bootstrap/                # Local Bootstrap 5 CSS and JavaScript
│       ├── bootstrap-icons/          # Local Bootstrap Icons CSS and fonts
│       └── chart.js/                 # Local Chart.js bundle
│
└── uploads/
    └── .htaccess                     # Prevents script execution in uploaded files
```

## 5. Requirements

- Windows with XAMPP, or another environment with Apache and PHP.
- PHP 8.0 or later (PHP 8.1+ recommended).
- MySQL 8.0+ or compatible MariaDB.
- PHP extensions: `pdo`, `pdo_mysql`, `fileinfo` (recommended for upload MIME checks), and standard session support.
- Apache configured to allow the project's `.htaccess` rules (`AllowOverride All`).

Check that `pdo_mysql` is enabled in the active `php.ini`. Restart Apache after changing PHP configuration.

## 6. Installation using XAMPP (Windows)

### Step 1 – Copy the project

1. Extract the project folder.
2. Copy/rename it to:

   ```text
   C:\xampp\htdocs\placeprep\
   ```

3. The root folder should contain `index.php`, `.htaccess`, `.env.example`, `database/`, `php/`, `public/`, and `uploads/`.

### Step 2 – Start services

1. Open the XAMPP Control Panel.
2. Start **Apache** and **MySQL**.

### Step 3 – Create and import the database

1. Open `http://localhost/phpmyadmin/`.
2. Choose **Import**.
3. Select and import `database/schema.sql` first. This script creates the `placeprep_db` database and its tables.
4. Import `database/seed.sql` second to add the sample content and demonstration records.

> **Important:** `schema.sql` contains `DROP TABLE IF EXISTS` statements. Importing it again will drop and recreate the listed application tables. Back up any data before re-importing it. The seed script inserts sample records and is intended for a fresh schema.

### Step 4 – Configure database access

1. Copy `.env.example` to a new file named `.env` in the project root.
2. Open `.env` and set the values to match your local MySQL setup.

Example for a default XAMPP installation:

```ini
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=placeprep_db
DB_USER=root
DB_PASS=

ADMIN_EMAIL=admin@placeprep.edu
ADMIN_INITIAL_PASSWORD=

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your.gmail@gmail.com
SMTP_PASS=your_16_char_app_password
SMTP_FROM_EMAIL=your.gmail@gmail.com
SMTP_FROM_NAME=PlacePrep
OTP_EXPIRY_MINUTES=10
```

- `DB_PASS` is blank only when your local MySQL root account has no password. Set your actual password otherwise.
- Keep `.env` private. Do not commit it or publish it.
- `ADMIN_INITIAL_PASSWORD` may be left empty if the application is to use its first-run administrator setup flow. If you configure it, use a strong password and follow the application's admin setup/login behavior.
- For **Gmail OTP email verification** during student registration: enable 2-Step Verification on your Gmail account, create a **Google App Password** (Google Account → Security → App passwords), and paste the 16-character password into `SMTP_PASS`. Ensure `extension=openssl` is enabled in `php.ini`.

### Step 5 – Open PlacePrep

Visit:

```text
http://localhost/placeprep/
```

The root `index.php` redirects to the login page. Use the student or administrator option as appropriate.

## 7. Demo student accounts

The seed file includes these sample student accounts. The seeded password is `Student@2026` for each account.

| Student | Email |
|---|---|
| Ananya Sharma | `ananya.sharma@college.edu` |
| Rohan Kulkarni | `rohan.kulkarni@college.edu` |
| Meera Nair | `meera.nair@college.edu` |

These are demonstration credentials. Change or remove demo accounts before deploying the application for real users. Create the administrator account through the administrator setup process; do not assume a seeded administrator account exists.

## 8. How to use the system

### Student

1. Register or sign in.
2. Complete/update the student profile.
3. Select one career and up to six subjects.
4. Take the initial skill assessment.
5. Review assessment scores, strengths, weaknesses, and skill gaps.
6. Follow the available learning plan and open lessons/resources.
7. Complete quizzes, practice questions, and assignments.
8. Upload useful study materials if required; wait for admin review before other students can access them.
9. Attempt placement tests and review performance information.
10. Request/attend mock interviews and use the feedback to improve.

### Administrator

1. Sign in through the administrator option.
2. Review the dashboard and student activity.
3. Manage student account status.
4. Manage careers, subjects, and questions.
5. Review pending student material uploads and approve or reject them.
6. Upload/manage administrator study materials.
7. Review mock interviews and enter feedback/scores.
8. Monitor reports and student performance.

## 9. API and implementation notes

- Browser-side code is plain JavaScript and calls PHP endpoints under `php/api/`.
- Shared frontend request and utility functions are defined in `public/assets/js/api.js`.
- PHP uses PDO for database access and prepared statements.
- Authentication is session-based; frontend requests use same-origin credentials.
- The local Bootstrap, Bootstrap Icons, and Chart.js files are already included under `public/vendor/`; npm installation is not needed.
- The PHP API files are grouped by feature/module to keep responsibilities separated.

## 10. Upload configuration

Student and admin study-material uploads are stored under the root `uploads/` directory. Ensure the Apache/PHP process can write to this directory.

In `php.ini`, check values suitable for your expected material size, for example:

```ini
file_uploads = On
upload_max_filesize = 10M
post_max_size = 12M
```

Restart Apache after changing `php.ini`. The upload handler and application rules should remain the primary controls for allowed file types and size. Do not make the uploads directory executable. Its `.htaccess` file blocks common PHP script extensions; retain it when deploying.

## 11. Troubleshooting

| Problem | Things to check |
|---|---|
| Browser shows 404 | Confirm the folder is inside `htdocs` and the URL folder name matches. |
| Database connection error | Check that MySQL is running and `.env` database values are correct. |
| `could not find driver` | Enable `pdo_mysql` in the PHP configuration used by Apache. |
| API returns 500 | Check Apache/PHP error logs and confirm the schema was imported. |
| Login/register request fails | Confirm the database is seeded/available and inspect the API response in the browser Network tab. |
| Upload fails | Check `file_uploads`, upload size limits, and write permission for `uploads/`. |
| `.htaccess` causes 500 | Confirm Apache has `mod_rewrite`/required modules enabled and `AllowOverride All` configured. |
| Dashboard redirects to login | Confirm the PHP session cookie is enabled and that the user account is active. |

## 12. Security and deployment checklist

- Use HTTPS in any non-local deployment.
- Set a strong MySQL account password and least-privilege database permissions.
- Use a strong administrator password and remove demo student accounts/data.
- Never upload `.env`, database dumps, credentials, or private student information to a public repository.
- Keep PHP and MySQL patched and configure production error logging without displaying stack traces to users.
- Keep uploaded files outside executable paths where practical; validate file extension, MIME type, size, and access permissions.
- Back up the database and uploaded materials regularly.
- Review Apache access rules and session settings before public deployment.

## 13. Removed development leftovers

The cleaned project intentionally excludes the unused Node/Vite/TypeScript setup and AI Studio placeholder files, including `package.json`, `tsconfig.json`, `vite.config.ts`, `.env.local`, and the previous generated README files. They are not required to run this PHP application.

## 14. Project summary

**Project:** Placement Learning and Career Preparation System (PlacePrep)  
**Frontend:** HTML, CSS, JavaScript, Bootstrap 5  
**Backend:** PHP  
**Database:** MySQL  
**Run environment:** Apache / XAMPP (recommended for local development)
