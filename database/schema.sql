-- =====================================================================
-- PlacePrep - Placement Learning and Career Preparation System
-- Complete Normalized MySQL 8.0 Database Schema
-- =====================================================================

CREATE DATABASE IF NOT EXISTS placeprep_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE placeprep_db;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS mock_interviews;
DROP TABLE IF EXISTS test_attempts;
DROP TABLE IF EXISTS placement_tests;
DROP TABLE IF EXISTS study_materials;
DROP TABLE IF EXISTS assignment_submissions;
DROP TABLE IF EXISTS assignments;
DROP TABLE IF EXISTS quiz_attempts;
DROP TABLE IF EXISTS student_lesson_progress;
DROP TABLE IF EXISTS lessons;
DROP TABLE IF EXISTS topics;
DROP TABLE IF EXISTS assessment_results;
DROP TABLE IF EXISTS assessment_attempts;
DROP TABLE IF EXISTS questions;
DROP TABLE IF EXISTS student_subjects;
DROP TABLE IF EXISTS student_profiles;
DROP TABLE IF EXISTS career_subjects;
DROP TABLE IF EXISTS subjects;
DROP TABLE IF EXISTS careers;
DROP TABLE IF EXISTS email_otps;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

-- 1. Users (Students & Admins)
CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student', 'admin') NOT NULL DEFAULT 'student',
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  email_verified TINYINT(1) NOT NULL DEFAULT 0,
  email_verified_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_status (status)
) ENGINE=InnoDB;

-- 1b. Email Verification OTPs (hashed codes & single-use verification tokens)
CREATE TABLE email_otps (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(160) NOT NULL,
  otp_hash VARCHAR(255) NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  max_attempts TINYINT UNSIGNED NOT NULL DEFAULT 5,
  expires_at DATETIME NOT NULL,
  verified_at DATETIME NULL DEFAULT NULL,
  verification_token_hash VARCHAR(255) NULL DEFAULT NULL,
  consumed_at DATETIME NULL DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_email_otps_email_created (email, created_at),
  INDEX idx_email_otps_email_expires (email, expires_at)
) ENGINE=InnoDB;

-- 2. Careers (One career per student)
CREATE TABLE careers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  code VARCHAR(32) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  target_readiness_score TINYINT UNSIGNED NOT NULL DEFAULT 75,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 3. Subjects (Student selects max 6 subjects)
CREATE TABLE subjects (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  code VARCHAR(32) NOT NULL UNIQUE,
  category ENUM('technical', 'aptitude', 'core', 'communication') NOT NULL DEFAULT 'technical',
  description TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 4. Career <-> Subject mapping (recommended subjects & weightage)
CREATE TABLE career_subjects (
  career_id INT UNSIGNED NOT NULL,
  subject_id INT UNSIGNED NOT NULL,
  weightage TINYINT UNSIGNED NOT NULL DEFAULT 100,
  is_core TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (career_id, subject_id),
  CONSTRAINT fk_cs_career FOREIGN KEY (career_id) REFERENCES careers(id) ON DELETE CASCADE,
  CONSTRAINT fk_cs_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. Student Profiles
CREATE TABLE student_profiles (
  user_id INT UNSIGNED PRIMARY KEY,
  roll_number VARCHAR(40) DEFAULT '',
  department VARCHAR(100) DEFAULT '',
  semester VARCHAR(20) DEFAULT '',
  cgpa DECIMAL(3,2) DEFAULT NULL,
  phone VARCHAR(25) DEFAULT '',
  career_id INT UNSIGNED DEFAULT NULL,
  bio TEXT,
  initial_assessment_completed TINYINT(1) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sp_career FOREIGN KEY (career_id) REFERENCES careers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 6. Student Selected Subjects (max 6 enforced at application & trigger level)
CREATE TABLE student_subjects (
  user_id INT UNSIGNED NOT NULL,
  subject_id INT UNSIGNED NOT NULL,
  selected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, subject_id),
  CONSTRAINT fk_ss_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ss_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. Question Bank (Used for initial assessment, quizzes, technical, aptitude & mock tests)
CREATE TABLE questions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subject_id INT UNSIGNED NOT NULL,
  question_type ENUM('assessment', 'quiz', 'technical', 'aptitude', 'mock') NOT NULL DEFAULT 'assessment',
  difficulty ENUM('easy', 'medium', 'hard') NOT NULL DEFAULT 'medium',
  question_text TEXT NOT NULL,
  option_a VARCHAR(300) NOT NULL,
  option_b VARCHAR(300) NOT NULL,
  option_c VARCHAR(300) NOT NULL,
  option_d VARCHAR(300) NOT NULL,
  correct_option ENUM('a', 'b', 'c', 'd') NOT NULL,
  explanation TEXT,
  created_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_q_subject_type (subject_id, question_type),
  CONSTRAINT fk_q_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  CONSTRAINT fk_q_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 8. Initial Skill Assessment Attempts
CREATE TABLE assessment_attempts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  career_id INT UNSIGNED DEFAULT NULL,
  total_questions INT UNSIGNED NOT NULL,
  correct_answers INT UNSIGNED NOT NULL,
  score_percent DECIMAL(5,2) NOT NULL,
  taken_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_aa_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_aa_career FOREIGN KEY (career_id) REFERENCES careers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 9. Per-Subject Assessment Breakdown & Skill-Gap Analysis
CREATE TABLE assessment_results (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  attempt_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  subject_id INT UNSIGNED NOT NULL,
  total_questions INT UNSIGNED NOT NULL,
  correct_answers INT UNSIGNED NOT NULL,
  score_percent DECIMAL(5,2) NOT NULL,
  benchmark_percent DECIMAL(5,2) NOT NULL DEFAULT 75.00,
  gap_percent DECIMAL(5,2) NOT NULL,
  proficiency ENUM('strong', 'moderate', 'weak') NOT NULL,
  INDEX idx_ar_user_subject (user_id, subject_id),
  CONSTRAINT fk_ar_attempt FOREIGN KEY (attempt_id) REFERENCES assessment_attempts(id) ON DELETE CASCADE,
  CONSTRAINT fk_ar_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ar_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 10. Topics within Subjects
CREATE TABLE topics (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subject_id INT UNSIGNED NOT NULL,
  title VARCHAR(160) NOT NULL,
  summary TEXT,
  difficulty ENUM('beginner', 'intermediate', 'advanced') NOT NULL DEFAULT 'beginner',
  display_order INT UNSIGNED NOT NULL DEFAULT 1,
  CONSTRAINT fk_topic_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 11. Lessons within Topics (Notes, PDF, Video links)
CREATE TABLE lessons (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  topic_id INT UNSIGNED NOT NULL,
  subject_id INT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  content_type ENUM('reading', 'video', 'pdf') NOT NULL DEFAULT 'reading',
  content_body TEXT,
  resource_url VARCHAR(500) DEFAULT '',
  duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 20,
  display_order INT UNSIGNED NOT NULL DEFAULT 1,
  CONSTRAINT fk_lesson_topic FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE,
  CONSTRAINT fk_lesson_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 12. Student Lesson Progress
CREATE TABLE student_lesson_progress (
  user_id INT UNSIGNED NOT NULL,
  lesson_id INT UNSIGNED NOT NULL,
  status ENUM('not_started', 'in_progress', 'completed') NOT NULL DEFAULT 'completed',
  completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, lesson_id),
  CONSTRAINT fk_slp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_slp_lesson FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 13. Quiz Attempts
CREATE TABLE quiz_attempts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  subject_id INT UNSIGNED NOT NULL,
  total_questions INT UNSIGNED NOT NULL,
  correct_answers INT UNSIGNED NOT NULL,
  score_percent DECIMAL(5,2) NOT NULL,
  attempted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_qa_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_qa_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 14. Assignments & Submissions
CREATE TABLE assignments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subject_id INT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  due_date DATE NOT NULL,
  max_marks SMALLINT UNSIGNED NOT NULL DEFAULT 20,
  created_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_asg_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  CONSTRAINT fk_asg_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE assignment_submissions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  assignment_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  submission_text TEXT NOT NULL,
  resource_link VARCHAR(500) DEFAULT '',
  status ENUM('submitted', 'graded') NOT NULL DEFAULT 'submitted',
  marks_obtained SMALLINT UNSIGNED DEFAULT NULL,
  feedback TEXT,
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_assignment_user (assignment_id, user_id),
  CONSTRAINT fk_sub_assignment FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
  CONSTRAINT fk_sub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 15. Study Materials (Uploaded by Admins or Students; student uploads need approval)
CREATE TABLE study_materials (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subject_id INT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  material_type ENUM('pdf', 'notes', 'video', 'slides') NOT NULL DEFAULT 'pdf',
  external_url VARCHAR(500) DEFAULT '',
  file_name VARCHAR(255) DEFAULT '',
  stored_name VARCHAR(255) DEFAULT '',
  file_size INT UNSIGNED DEFAULT 0,
  uploaded_by INT UNSIGNED NOT NULL,
  uploader_role ENUM('student', 'admin') NOT NULL DEFAULT 'student',
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  review_note TEXT,
  reviewed_by INT UNSIGNED DEFAULT NULL,
  reviewed_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sm_status (status),
  INDEX idx_sm_subject (subject_id),
  CONSTRAINT fk_sm_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  CONSTRAINT fk_sm_uploader FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sm_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 16. Placement Tests (Technical, Aptitude, Full Mock) & Attempts
CREATE TABLE placement_tests (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  test_type ENUM('technical', 'aptitude', 'mock') NOT NULL,
  description TEXT,
  duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  total_questions TINYINT UNSIGNED NOT NULL DEFAULT 10,
  passing_percent DECIMAL(5,2) NOT NULL DEFAULT 60.00,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE test_attempts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  test_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  total_questions INT UNSIGNED NOT NULL,
  correct_answers INT UNSIGNED NOT NULL,
  score_percent DECIMAL(5,2) NOT NULL,
  time_taken_seconds INT UNSIGNED NOT NULL DEFAULT 0,
  passed TINYINT(1) NOT NULL DEFAULT 0,
  taken_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ta_test FOREIGN KEY (test_id) REFERENCES placement_tests(id) ON DELETE CASCADE,
  CONSTRAINT fk_ta_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 17. Mock Interviews & Feedback
CREATE TABLE mock_interviews (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  career_id INT UNSIGNED DEFAULT NULL,
  interview_type ENUM('technical', 'hr', 'behavioral', 'system_design') NOT NULL DEFAULT 'technical',
  preferred_date DATE NOT NULL,
  preferred_time VARCHAR(20) NOT NULL DEFAULT '10:30 AM',
  student_notes TEXT,
  status ENUM('scheduled', 'completed', 'cancelled') NOT NULL DEFAULT 'scheduled',
  technical_score TINYINT UNSIGNED DEFAULT NULL,
  communication_score TINYINT UNSIGNED DEFAULT NULL,
  problem_solving_score TINYINT UNSIGNED DEFAULT NULL,
  overall_score DECIMAL(5,2) DEFAULT NULL,
  interviewer_feedback TEXT,
  strengths TEXT,
  improvements TEXT,
  reviewed_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_mi_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_mi_career FOREIGN KEY (career_id) REFERENCES careers(id) ON DELETE SET NULL,
  CONSTRAINT fk_mi_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;
