-- =====================================================================
-- PlacePrep - Seed Data (Careers, Subjects, Topics, Lessons, Questions,
-- Assignments, Placement Tests, Sample Student Records)
-- Note: Admin password is NOT hardcoded in SQL; run the first-time
-- Admin Setup screen in the app or set ADMIN_INITIAL_PASSWORD in .env.
-- =====================================================================

USE placeprep_db;

-- Careers (One per student)
INSERT INTO careers (id, name, code, description, target_readiness_score) VALUES
(1, 'Software Development Engineer', 'SDE', 'Full-lifecycle software engineering covering data structures, algorithms, system design, and core computer science.', 80),
(2, 'Full-Stack Web Developer', 'FSWD', 'End-to-end web application development across frontend interfaces, REST APIs, relational databases, and deployment.', 75),
(3, 'Data Analyst & BI Specialist', 'DATA', 'SQL analytics, statistical reasoning, Python data wrangling, dashboards, and quantitative decision support.', 75),
(4, 'Cloud & DevOps Engineer', 'DEVOPS', 'Operating systems, networking, Linux automation, containerization, CI/CD pipelines, and cloud architecture.', 78);

-- Subjects (Students select up to 6)
INSERT INTO subjects (id, name, code, category, description) VALUES
(1, 'Data Structures & Algorithms', 'DSA', 'technical', 'Arrays, linked lists, trees, graphs, sorting, searching, dynamic programming, and time-space complexity.'),
(2, 'Database Management & SQL', 'DBMS', 'core', 'ER modeling, normalization, ACID transactions, indexing, SQL joins, subqueries, and query optimization.'),
(3, 'Object-Oriented Programming', 'OOP', 'core', 'Encapsulation, inheritance, polymorphism, abstraction, SOLID principles, and classic design patterns.'),
(4, 'Operating Systems', 'OS', 'core', 'Processes, threads, CPU scheduling, deadlocks, memory management, paging, and synchronization.'),
(5, 'Computer Networks', 'CN', 'core', 'OSI & TCP/IP models, HTTP/HTTPS, DNS, routing protocols, sockets, and congestion control.'),
(6, 'Web Development Fundamentals', 'WEB', 'technical', 'HTML5, CSS3, JavaScript DOM, HTTP APIs, Bootstrap responsive layouts, PHP sessions, and security basics.'),
(7, 'Quantitative Aptitude', 'APT', 'aptitude', 'Percentages, ratios, probability, permutations, time-speed-distance, work-time, and data interpretation.'),
(8, 'Logical Reasoning & Verbal', 'LRV', 'aptitude', 'Syllogisms, seating arrangements, blood relations, coding-decoding, and reading comprehension.'),
(9, 'System Design Basics', 'SYS', 'technical', 'Scalability, load balancing, caching, sharding, REST architecture, and message queues.'),
(10, 'HR & Communication Skills', 'COMM', 'communication', 'STAR behavioral answers, self-introduction, group discussions, resume articulation, and interview etiquette.');

-- Career -> Recommended Subjects
INSERT INTO career_subjects (career_id, subject_id, weightage, is_core) VALUES
(1, 1, 100, 1), (1, 2, 85, 1), (1, 3, 90, 1), (1, 4, 80, 1), (1, 7, 75, 1), (1, 9, 75, 0),
(2, 6, 100, 1), (2, 2, 90, 1), (2, 3, 85, 1), (2, 1, 80, 1), (2, 5, 70, 0), (2, 10, 75, 1),
(3, 2, 100, 1), (3, 7, 95, 1), (3, 8, 90, 1), (3, 1, 70, 0), (3, 6, 65, 0), (3, 10, 80, 1),
(4, 4, 100, 1), (4, 5, 100, 1), (4, 9, 90, 1), (4, 2, 80, 1), (4, 7, 70, 0), (4, 10, 75, 1);

-- Topics
INSERT INTO topics (id, subject_id, title, summary, difficulty, display_order) VALUES
(1, 1, 'Arrays, Hashing & Complexity', 'Big-O analysis, prefix sums, hash maps, and two-pointer patterns.', 'beginner', 1),
(2, 1, 'Trees, Graphs & Dynamic Programming', 'BFS/DFS traversals, binary search trees, shortest paths, and memoization.', 'intermediate', 2),
(3, 2, 'SQL Joins, Grouping & Subqueries', 'Inner/outer joins, window functions, aggregations, and correlated subqueries.', 'beginner', 1),
(4, 2, 'Normalization & Transactions', '1NF to BCNF, ACID guarantees, isolation levels, and B-Tree indexing.', 'intermediate', 2),
(5, 3, 'Four Pillars of OOP', 'Encapsulation, abstraction, inheritance, and runtime polymorphism.', 'beginner', 1),
(6, 4, 'Processes, Threads & Scheduling', 'FCFS, SJF, Round Robin, context switching, and IPC basics.', 'beginner', 1),
(7, 5, 'HTTP, DNS & Transport Layer', 'TCP 3-way handshake, UDP vs TCP, TLS basics, and REST status codes.', 'beginner', 1),
(8, 6, 'Frontend, PHP & Web Security', 'Responsive grids, async fetch, prepared statements, and XSS/CSRF defense.', 'beginner', 1),
(9, 7, 'Core Arithmetic & Probability', 'Percentages, ratios, averages, permutations, and combinations.', 'beginner', 1),
(10, 8, 'Analytical Puzzles & Syllogisms', 'Number series, seating arrangements, and deductive reasoning.', 'beginner', 1),
(11, 9, 'Caching, Load Balancing & Scaling', 'Horizontal vs vertical scaling, Redis cache patterns, and stateless APIs.', 'intermediate', 1),
(12, 10, 'Behavioral Storytelling (STAR)', 'Structuring answers for leadership, conflict, and project deep-dives.', 'beginner', 1);

-- Lessons
INSERT INTO lessons (id, topic_id, subject_id, title, content_type, content_body, resource_url, duration_minutes, display_order) VALUES
(1, 1, 1, 'Understanding Time and Space Complexity', 'reading', 'Master Big-O, Omega, and Theta notation. Learn to spot O(n), O(n log n), and O(n^2) loops quickly during technical interviews.', '', 25, 1),
(2, 1, 1, 'Two-Pointer and Sliding Window Patterns', 'video', 'Step-by-step walkthrough of subarray sum, longest substring without repeating characters, and pair sum problems.', 'https://www.youtube.com/watch?v=On03HWe2tZM', 35, 2),
(3, 2, 1, 'Graph Traversal Cheat Sheet (BFS & DFS)', 'pdf', 'Compact printable guide comparing adjacency lists vs matrices, queue vs stack traversals, and cycle detection.', '', 30, 1),
(4, 3, 2, 'SQL Joins Visual Reference', 'reading', 'Clear diagrams and real placement queries covering INNER, LEFT, RIGHT, FULL OUTER, and SELF joins with GROUP BY HAVING.', '', 25, 1),
(5, 4, 2, 'ACID Properties & Transaction Isolation', 'reading', 'Compare Read Uncommitted, Read Committed, Repeatable Read, and Serializable levels with dirty read and phantom read examples.', '', 30, 1),
(6, 5, 3, 'OOP Principles in Java, C++ & PHP', 'reading', 'Practical comparison of abstract classes, interfaces, method overloading vs overriding, and composition over inheritance.', '', 25, 1),
(7, 6, 4, 'CPU Scheduling Algorithms Compared', 'reading', 'Calculate average waiting time and turnaround time for FCFS, SJF, SRTF, Priority, and Round Robin with Gantt charts.', '', 30, 1),
(8, 7, 5, 'Inside the HTTP Request Lifecycle', 'reading', 'Trace DNS resolution, TCP handshake, TLS negotiation, HTTP headers, cookies, and status codes from browser click to response.', '', 20, 1),
(9, 8, 6, 'Building Secure PHP + MySQL Forms', 'reading', 'Use PDO prepared statements, password_hash with bcrypt, session regeneration, and htmlspecialchars escaping on every form.', '', 35, 1),
(10, 9, 7, 'High-Speed Aptitude Shortcuts', 'pdf', 'Essential formulas for percentages, profit-loss, compound interest, relative speed, and work-efficiency ratio problems.', '', 30, 1),
(11, 10, 8, 'Solving Syllogisms with Venn Diagrams', 'reading', 'Rapid elimination technique for All, Some, No, and Some Not statement-conclusion questions under 45 seconds.', '', 20, 1),
(12, 11, 9, 'Designing a URL Shortener', 'reading', 'Walk through requirements estimation, hash collision handling, database schema, caching hot links, and read scaling.', '', 35, 1),
(13, 12, 10, 'Mastering the STAR Method for HR Rounds', 'reading', 'Framework for Situation, Task, Action, and Result responses with five sample engineering project stories.', '', 20, 1);

-- Question Bank (diverse subjects & types)
INSERT INTO questions (subject_id, question_type, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation) VALUES
(1, 'assessment', 'easy', 'What is the worst-case time complexity of binary search on a sorted array of size n?', 'O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'b', 'Binary search halves the search interval on every comparison, taking O(log n) steps.'),
(1, 'assessment', 'medium', 'Which data structure is primarily used to implement Breadth-First Search (BFS)?', 'Stack', 'Queue', 'Min-Heap', 'Trie', 'b', 'BFS explores nodes level by level using a FIFO queue.'),
(1, 'quiz', 'medium', 'What is the average time complexity of searching a key in a well-sized hash table?', 'O(1)', 'O(log n)', 'O(n)', 'O(n^2)', 'a', 'With a good hash function and low load factor, lookup runs in constant expected time.'),
(1, 'technical', 'hard', 'Which sorting algorithm is stable AND guarantees O(n log n) time in the worst case?', 'Quick Sort', 'Heap Sort', 'Merge Sort', 'Selection Sort', 'c', 'Merge Sort preserves relative ordering of equal keys and always takes O(n log n).'),
(2, 'assessment', 'easy', 'Which SQL clause filters grouped records after aggregation?', 'WHERE', 'HAVING', 'ORDER BY', 'DISTINCT', 'b', 'WHERE filters rows before grouping; HAVING filters aggregated groups.'),
(2, 'assessment', 'medium', 'In database transactions, what does the I in ACID stand for?', 'Integrity', 'Isolation', 'Indexing', 'Immutability', 'b', 'Isolation ensures concurrent transactions do not interfere with each other.'),
(2, 'quiz', 'medium', 'Which normal form eliminates transitive dependency of non-key attributes on a primary key?', '1NF', '2NF', '3NF', 'BCNF only', 'c', 'Third Normal Form (3NF) removes transitive functional dependencies.'),
(2, 'technical', 'medium', 'Which JOIN returns all rows from the left table and matched rows from the right table?', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'CROSS JOIN', 'b', 'LEFT JOIN preserves every row from the left table, filling unmatched right columns with NULL.'),
(3, 'assessment', 'easy', 'Which OOP principle hides internal implementation details and exposes only essential features?', 'Inheritance', 'Abstraction', 'Overloading', 'Serialization', 'b', 'Abstraction exposes what an object does while hiding how it accomplishes it.'),
(3, 'assessment', 'medium', 'Runtime polymorphism in OOP is typically achieved through:', 'Method overriding', 'Method overloading', 'Static methods', 'Constructors', 'a', 'Dynamic dispatch resolves overridden methods based on the actual object type at runtime.'),
(3, 'quiz', 'easy', 'A class inheriting properties from another class exemplifies:', 'Encapsulation', 'Inheritance', 'Cohesion', 'Coupling', 'b', 'Inheritance models an is-a relationship to reuse and extend behavior.'),
(4, 'assessment', 'easy', 'Which scheduling algorithm can cause starvation of long processes?', 'Round Robin', 'FCFS', 'Shortest Job First (SJF)', 'FIFO', 'c', 'Continuous arrival of short jobs can indefinitely delay longer jobs in SJF.'),
(4, 'assessment', 'medium', 'Which condition is NOT one of the four Coffman conditions for deadlock?', 'Mutual Exclusion', 'Hold and Wait', 'Preemption', 'Circular Wait', 'c', 'Deadlock requires NO preemption, not preemption.'),
(4, 'technical', 'medium', 'What is thrashing in an operating system?', 'CPU overheating', 'Excessive paging reducing useful execution', 'Disk fragmentation', 'Stack overflow in user threads', 'b', 'Thrashing happens when processes spend more time swapping pages than executing.'),
(5, 'assessment', 'easy', 'Which HTTP status code indicates a resource was successfully created?', '200', '201', '301', '404', 'b', 'HTTP 201 Created confirms that a POST request created a new resource.'),
(5, 'assessment', 'medium', 'Which layer of the OSI model handles end-to-end reliable delivery and flow control?', 'Network', 'Data Link', 'Transport', 'Session', 'c', 'The Transport layer (TCP/UDP) provides host-to-host communication and reliability.'),
(5, 'technical', 'easy', 'Which protocol translates domain names like example.com into IP addresses?', 'DHCP', 'DNS', 'SMTP', 'ARP', 'b', 'DNS (Domain Name System) resolves human-readable hostnames to IP addresses.'),
(6, 'assessment', 'easy', 'Which technique best prevents SQL injection in PHP with MySQL?', 'Client-side regex', 'Prepared statements with bound parameters', 'Base64 encoding inputs', 'Using POST instead of GET', 'b', 'Prepared statements separate SQL structure from user data safely.'),
(6, 'quiz', 'easy', 'Which Bootstrap 5 class creates a responsive 3-column grid on medium screens and above?', 'col-3', 'col-md-4', 'row-md-3', 'grid-3', 'b', 'Bootstrap uses a 12-column grid, so 12 / 3 = 4 (col-md-4).'),
(6, 'technical', 'medium', 'Which HTTP response header helps prevent browsers from MIME-sniffing a response?', 'X-Content-Type-Options: nosniff', 'Cache-Control: no-cache', 'Accept: */*', 'Connection: close', 'a', 'Setting nosniff instructs browsers to strictly follow the declared Content-Type.'),
(7, 'aptitude', 'easy', 'If a laptop priced at Rs. 40,000 is discounted by 15%, what is the selling price?', 'Rs. 32,000', 'Rs. 34,000', 'Rs. 35,000', 'Rs. 36,000', 'b', '15% of 40,000 is 6,000. 40,000 - 6,000 = 34,000.'),
(7, 'aptitude', 'medium', 'A train 150m long passes a pole in 10 seconds. What is its speed in km/h?', '45 km/h', '50 km/h', '54 km/h', '60 km/h', 'c', 'Speed = 15 m/s. Multiply by 18/5 to get 54 km/h.'),
(7, 'aptitude', 'medium', 'If 6 workers complete a task in 12 days, how many days will 9 workers take at the same rate?', '6 days', '8 days', '9 days', '18 days', 'b', 'Total work = 6 * 12 = 72 worker-days. 72 / 9 = 8 days.'),
(8, 'aptitude', 'easy', 'Find the next number in the series: 2, 6, 12, 20, 30, ?', '36', '40', '42', '44', 'c', 'Differences are +4, +6, +8, +10, so next difference is +12 giving 42.'),
(8, 'aptitude', 'medium', 'Statements: All engineers are coders. Some coders are designers. Which conclusion follows definitely?', 'All designers are engineers', 'Some designers are coders', 'No engineer is a designer', 'All coders are engineers', 'b', 'From Some coders are designers, the converse Some designers are coders always follows.'),
(8, 'mock', 'medium', 'Pointing to a photograph, Maya says, "He is the son of my mother''s only son." Who is the boy to Maya?', 'Brother', 'Nephew', 'Cousin', 'Uncle', 'b', 'Maya''s mother''s only son is Maya''s brother; his son is Maya''s nephew.'),
(9, 'technical', 'medium', 'What is the main benefit of placing a Redis cache in front of a primary MySQL database?', 'Enforces foreign keys', 'Reduces read latency and DB load for hot data', 'Replaces backups', 'Encrypts HTML templates', 'b', 'In-memory caches serve frequently accessed reads in sub-millisecond time.'),
(9, 'mock', 'medium', 'Why should REST API servers be designed statelessly for horizontal scaling?', 'So any server instance can handle any client request', 'To remove HTTPS overhead', 'To disable database indexing', 'So browsers stop caching CSS', 'a', 'Stateless nodes allow load balancers to route requests to any healthy replica.'),
(10, 'assessment', 'easy', 'In the STAR interview framework, what does the letter R stand for?', 'Reason', 'Result', 'Review', 'Requirement', 'b', 'Result highlights the measurable outcome achieved by your actions.'),
(10, 'mock', 'easy', 'What is the most effective way to answer "Tell me about a weakness"?', 'Claim you have no weaknesses', 'Share a real skill gap and concrete steps you are taking to improve', 'Criticize a former teammate', 'Avoid answering the question', 'b', 'Self-awareness paired with deliberate improvement signals growth mindset.');

-- Assignments
INSERT INTO assignments (id, subject_id, title, description, due_date, max_marks) VALUES
(1, 1, 'Top 10 Array & Hashing Problems', 'Solve Two Sum, Valid Anagram, Group Anagrams, Product Except Self, and Kadane''s Algorithm. Submit your approach summary and repository link.', '2027-01-18', 20),
(2, 2, 'University Placement Schema & SQL Queries', 'Write normalized 3NF DDL statements and 5 complex JOIN + GROUP BY queries answering placement statistics questions.', '2027-01-22', 25),
(3, 6, 'Responsive Student Portfolio Page', 'Build a mobile-first Bootstrap 5 profile page with semantic HTML5 sections, accessible contrast, and clean navigation.', '2027-01-28', 20),
(4, 10, 'Prepare 3 STAR Behavioral Stories', 'Document three project situations highlighting teamwork, debugging under pressure, and measurable impact.', '2027-02-02', 15);

-- Placement Tests (Technical, Aptitude, Full Mock)
INSERT INTO placement_tests (id, title, test_type, description, duration_minutes, total_questions, passing_percent) VALUES
(1, 'Core CS & Technical Screening Test', 'technical', 'Timed assessment covering DSA, SQL, Operating Systems, Computer Networks, and Web Security fundamentals.', 20, 8, 60.00),
(2, 'Quantitative Aptitude & Logical Reasoning', 'aptitude', 'Standard campus placement round covering percentages, speed-time-distance, ratios, series, and syllogisms.', 15, 6, 60.00),
(3, 'Full-Length Campus Placement Mock Test', 'mock', 'Combined technical, aptitude, system design, and communication simulation matching Tier-1 recruitment rounds.', 30, 12, 65.00);

-- Sample Student Accounts (password: Student@2026)
INSERT INTO users (id, full_name, email, password_hash, role, status, created_at) VALUES
(1, 'Ananya Sharma', 'ananya.sharma@college.edu', '$2y$10$5BQymJcss3OzGzxTEEDCdeEhRE41b8tZUbOj06u0cxwgzHBQ7Umfi', 'student', 'active', '2026-11-12 08:30:00'),
(2, 'Rohan Kulkarni', 'rohan.kulkarni@college.edu', '$2y$10$5BQymJcss3OzGzxTEEDCdeEhRE41b8tZUbOj06u0cxwgzHBQ7Umfi', 'student', 'active', '2026-11-18 10:15:00'),
(3, 'Meera Nair', 'meera.nair@college.edu', '$2y$10$5BQymJcss3OzGzxTEEDCdeEhRE41b8tZUbOj06u0cxwgzHBQ7Umfi', 'student', 'active', '2026-11-25 14:00:00');

INSERT INTO student_profiles (user_id, roll_number, department, semester, cgpa, phone, career_id, bio, initial_assessment_completed) VALUES
(1, 'CS23B014', 'Computer Science', 'Semester 6', 8.60, '9876543210', 1, 'Focused on backend systems, DSA, and database internals.', 1),
(2, 'IT23B042', 'Information Technology', 'Semester 6', 7.90, '9822334455', 2, 'Building responsive full-stack web apps with PHP and MySQL.', 1),
(3, 'DS23B009', 'Data Science', 'Semester 7', 8.90, '9811223344', 3, 'Passionate about SQL analytics and quantitative problem solving.', 1);

INSERT INTO student_subjects (user_id, subject_id) VALUES
(1, 1), (1, 2), (1, 3), (1, 4), (1, 7), (1, 9),
(2, 6), (2, 2), (2, 3), (2, 1), (2, 10),
(3, 2), (3, 7), (3, 8), (3, 10);

INSERT INTO assessment_attempts (id, user_id, career_id, total_questions, correct_answers, score_percent, taken_at) VALUES
(1, 1, 1, 12, 8, 66.67, '2026-12-01 11:00:00'),
(2, 2, 2, 10, 7, 70.00, '2026-12-03 15:20:00'),
(3, 3, 3, 8, 7, 87.50, '2026-12-05 09:45:00');

INSERT INTO assessment_results (attempt_id, user_id, subject_id, total_questions, correct_answers, score_percent, benchmark_percent, gap_percent, proficiency) VALUES
(1, 1, 1, 2, 2, 100.00, 80.00, 0.00, 'strong'),
(1, 1, 2, 2, 2, 100.00, 80.00, 0.00, 'strong'),
(1, 1, 3, 2, 1, 50.00, 80.00, 30.00, 'moderate'),
(1, 1, 4, 2, 1, 50.00, 80.00, 30.00, 'moderate'),
(1, 1, 7, 2, 1, 50.00, 80.00, 30.00, 'moderate'),
(1, 1, 9, 2, 1, 50.00, 80.00, 30.00, 'moderate');

INSERT INTO student_lesson_progress (user_id, lesson_id, status, completed_at) VALUES
(1, 1, 'completed', '2026-12-06 12:00:00'),
(1, 4, 'completed', '2026-12-07 14:30:00'),
(1, 6, 'completed', '2026-12-08 17:10:00');

INSERT INTO quiz_attempts (user_id, subject_id, total_questions, correct_answers, score_percent, attempted_at) VALUES
(1, 1, 4, 3, 75.00, '2026-12-10 10:00:00'),
(2, 6, 3, 2, 66.70, '2026-12-11 16:00:00'),
(3, 2, 4, 4, 100.00, '2026-12-12 11:30:00');

INSERT INTO test_attempts (test_id, user_id, total_questions, correct_answers, score_percent, time_taken_seconds, passed, taken_at) VALUES
(1, 1, 8, 6, 75.00, 810, 1, '2026-12-14 15:00:00'),
(2, 3, 6, 5, 83.33, 590, 1, '2026-12-15 09:00:00');

INSERT INTO study_materials (subject_id, title, description, material_type, external_url, uploaded_by, uploader_role, status, review_note, created_at) VALUES
(1, 'DSA Patterns & Complexity Revision Guide', 'Concise handbook covering two pointers, sliding window, heaps, BFS/DFS, and DP templates for interviews.', 'pdf', 'https://cp-algorithms.com/', 1, 'admin', 'approved', 'Verified syllabus resource.', '2026-11-28 09:00:00'),
(2, 'SQL Interview Query Workbook', 'Annotated collection of 25 common JOIN, GROUP BY, subquery, and window function problems.', 'notes', 'https://www.postgresql.org/docs/current/tutorial.html', 3, 'student', 'approved', 'Clear examples approved for batch.', '2026-12-09 14:15:00'),
(4, 'Operating Systems Deadlock & Paging Notes', 'Student handwritten summary covering Coffman conditions, Banker''s algorithm, and LRU page replacement.', 'notes', 'https://pages.cs.wisc.edu/~remzi/OSTEP/', 1, 'student', 'pending', '', '2026-12-20 16:40:00'),
(7, 'Quantitative Aptitude Shortcut Sheet', 'Formula compilation for ratios, time-work, speed-distance, and probability problems.', 'slides', 'https://www.indiabix.com/aptitude/questions-and-answers/', 2, 'student', 'pending', '', '2026-12-22 11:20:00');

INSERT INTO mock_interviews (user_id, career_id, interview_type, preferred_date, preferred_time, student_notes, status, technical_score, communication_score, problem_solving_score, overall_score, interviewer_feedback, strengths, improvements, created_at) VALUES
(1, 1, 'technical', '2026-12-18', '11:00 AM', 'Practice graph traversals and DBMS indexing.', 'completed', 78, 82, 75, 78.30, 'Solid fundamentals on SQL indexing and arrays. Explain edge cases before coding.', 'Clear communication, calm debugging approach', 'Practice dynamic programming transitions aloud', '2026-12-10 10:00:00'),
(2, 2, 'hr', '2027-01-08', '02:30 PM', 'Preparing STAR answers for final semester project.', 'scheduled', NULL, NULL, NULL, NULL, '', '', '', '2026-12-21 13:00:00');

INSERT INTO assignment_submissions (assignment_id, user_id, submission_text, resource_link, status, marks_obtained, feedback, submitted_at) VALUES
(1, 1, 'Solved 8 out of 10 problems using hash maps and sliding window. Complexity notes attached in repo.', 'https://github.com/example/dsa-practice', 'graded', 18, 'Clean modular approach; add Kadane edge case for all-negative arrays.', '2026-12-16 18:00:00');
