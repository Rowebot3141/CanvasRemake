/* =====================================================================
   shared/data.js  ·  OWNER: shared (tell the group before changing)

   ALL DUMMY DATA for the prototype. Everything here is fictional.

   Dates are written as  [days from today, 'HH:MM']  (or a fixed date,
   ['2026-12-20', '23:59'])  so the demo always
   has work due today, tomorrow and this week, whatever day you open it.
     due:    [1, '23:59']   -> tomorrow at 11:59 PM
     due:    [-2, '23:59']  -> two days ago (missing if never submitted)
     unlock: [6, '07:00']   -> locked until 6 days from now

   `given` is the starting state from the "teacher's side":
     { state: 'graded', score, feedback, submittedAt, gradedAt, rubricScores }
     { state: 'submitted', submittedAt, late }
     { state: 'excused' }
   Anything the student does in the site is saved separately by
   shared/store.js, so this file is never changed while the site runs.

   The App.db helpers at the bottom answer questions about this data
   (find a course, today's A/B day, a course grade, ...).
   ===================================================================== */
(function () {
  'use strict';

  const student = {
    name: 'Rowe Jennings',
    firstName: 'Rowe',
    grade: 11,
    school: 'Bountiful High School',
  };

  /* ---------- Bell schedule ----------
     A days run periods 1-4, B days run periods 5-8 at the same times. */
  const bell = {
    slots: [
      { slot: 1, start: '07:50', end: '09:15' },
      { slot: 2, start: '09:22', end: '10:47' },
      { slot: 'lunch', start: '10:47', end: '11:22' },
      { slot: 3, start: '11:29', end: '12:54' },
      { slot: 4, start: '13:01', end: '14:26' },
    ],
    abStart: '2026-08-19', // first day of school, an A day
    noSchool: [
      { start: '2026-09-07', end: '2026-09-07', name: 'Labor Day' },
      { start: '2026-10-15', end: '2026-10-16', name: 'Fall break' },
      { start: '2026-11-25', end: '2026-11-27', name: 'Thanksgiving break' },
      { start: '2026-12-21', end: '2027-01-01', name: 'Winter break' },
      { start: '2027-01-18', end: '2027-01-18', name: 'Martin Luther King Jr. Day' },
      { start: '2027-02-15', end: '2027-02-15', name: "Presidents' Day" },
    ],
  };

  /* ---------- Courses ---------- */
  const courses = [
    {
      id: 'calc', name: 'AP Calculus AB', short: 'Calc', teacher: 'Mr. Hansen', room: '214',
      day: 'A', slot: 1, color: '#4f6bed',
      categories: [{ name: 'Tests', weight: 50 }, { name: 'Quizzes', weight: 30 }, { name: 'Homework', weight: 20 }],
      modules: ['Unit 3: Derivative Rules', 'Unit 4: Applications of Derivatives', 'Unit 5: Integrals'],
      syllabus: '<p>AP Calculus AB covers limits, derivatives, integrals and the Fundamental Theorem of Calculus, preparing you for the AP exam in May.</p><h3>Grading</h3><p>Tests 50%, quizzes 30%, homework 20%. Late homework is accepted up to 3 days late for 80% credit.</p><h3>Materials</h3><p>Graphing calculator (TI-84 or similar), a notebook for practice sets.</p>',
      resources: [
        { title: 'Desmos graphing calculator', url: 'https://www.desmos.com/calculator' },
        { title: 'AP Calculus AB course page', url: 'https://apstudents.collegeboard.org/courses/ap-calculus-ab' },
        { title: 'Khan Academy: Derivatives', url: 'https://www.khanacademy.org/math/ap-calculus-ab' },
      ],
    },
    {
      id: 'eng', name: 'Honors English 11', short: 'English', teacher: 'Ms. Ortiz', room: '108',
      day: 'A', slot: 2, color: '#d9480f',
      categories: [{ name: 'Essays', weight: 40 }, { name: 'Reading', weight: 30 }, { name: 'Participation', weight: 30 }],
      modules: ['The Great Gatsby', 'Argument Writing'],
      syllabus: '<p>Honors English 11 studies American literature alongside argument and research writing.</p><h3>Grading</h3><p>Essays 40%, reading checks 30%, discussion and participation 30%.</p><h3>Late work</h3><p>Essays lose 5% per day late. Talk to me before the due date if you need more time.</p>',
      resources: [
        { title: 'Purdue OWL: MLA formatting', url: 'https://owl.purdue.edu/owl/research_and_citation/mla_style/mla_formatting_and_style_guide/mla_general_format.html' },
        { title: 'Project Gutenberg: The Great Gatsby', url: 'https://www.gutenberg.org/ebooks/64317' },
      ],
    },
    {
      id: 'chem', name: 'Chemistry', short: 'Chem', teacher: 'Dr. Patel', room: '302',
      day: 'A', slot: 3, color: '#0ca678',
      categories: [{ name: 'Labs', weight: 40 }, { name: 'Tests', weight: 40 }, { name: 'Homework', weight: 20 }],
      modules: ['Unit 5: Stoichiometry', 'Unit 6: Gases'],
      syllabus: '<p>Chemistry explores matter, reactions and the math behind them, with weekly labs.</p><h3>Lab safety</h3><p>Goggles and closed-toe shoes are required for every lab.</p><h3>Grading</h3><p>Labs 40%, tests 40%, homework 20%.</p>',
      resources: [
        { title: 'PhET simulations', url: 'https://phet.colorado.edu/' },
        { title: 'Periodic table (Ptable)', url: 'https://ptable.com/' },
      ],
    },
    {
      id: 'ai', name: 'AI Fundamentals', short: 'AI', teacher: 'Mr. Webb', room: '120',
      day: 'A', slot: 4, color: '#7048e8',
      categories: [{ name: 'Projects', weight: 50 }, { name: 'Assignments', weight: 30 }, { name: 'Participation', weight: 20 }],
      modules: ['Unit 4: How Models Learn', 'Final Project'],
      syllabus: '<p>AI Fundamentals introduces how AI systems learn from data, where they fail, and how to use them responsibly.</p><h3>Final project</h3><p>Teams identify a real problem and design an AI-informed product, then test it with real users.</p><h3>Grading</h3><p>Projects 50%, assignments 30%, participation 20%.</p>',
      resources: [
        { title: 'TensorFlow Playground', url: 'https://playground.tensorflow.org/' },
        { title: 'Teachable Machine', url: 'https://teachablemachine.withgoogle.com/' },
      ],
    },
    {
      id: 'apush', name: 'AP U.S. History', short: 'APUSH', teacher: 'Mrs. Lund', room: '231',
      day: 'B', slot: 1, color: '#c2255c',
      categories: [{ name: 'Tests', weight: 40 }, { name: 'Writing', weight: 35 }, { name: 'Homework', weight: 25 }],
      modules: ['Period 6: 1865–1898', 'Period 7: 1890–1945'],
      syllabus: '<p>AP U.S. History follows American history from 1491 to the present, with practice in DBQs, LEQs and SAQs.</p><h3>Grading</h3><p>Tests 40%, writing 35%, homework 25%.</p>',
      resources: [
        { title: 'AP U.S. History course page', url: 'https://apstudents.collegeboard.org/courses/ap-united-states-history' },
        { title: 'Library of Congress primary sources', url: 'https://www.loc.gov/' },
      ],
    },
    {
      id: 'band', name: 'Band 3 Wind Ensemble', short: 'Band', teacher: 'Mr. Christensen', room: 'Band Room',
      day: 'B', slot: 2, color: '#f59f00',
      categories: [{ name: 'Practice', weight: 40 }, { name: 'Performances', weight: 40 }, { name: 'Playing Tests', weight: 20 }],
      modules: ['Winter Concert', 'Practice Logs'],
      syllabus: '<p>Band 3 Wind Ensemble is the top concert band. We rehearse concert literature, build ensemble skills and perform at every concert.</p><h3>Practice logs</h3><p>Log your home practice in Capstone as you go: how many minutes and what you worked on. Each weekly log needs a short description for every entry.</p><h3>Grading</h3><p>Practice 40%, performances 40%, playing tests 20%.</p>',
      resources: [
        { title: 'Online metronome and tuner', url: 'https://www.metronomeonline.com/' },
        { title: 'Utah Music Educators Association', url: 'https://umea.us/' },
      ],
    },
    {
      id: 'fit', name: 'Fitness for Life', short: 'Fitness', teacher: 'Coach Bennett', room: 'Gym',
      day: 'B', slot: 3, color: '#1098ad',
      categories: [{ name: 'Participation', weight: 60 }, { name: 'Assignments', weight: 40 }],
      modules: ['Personal Fitness Plan'],
      syllabus: '<p>Fitness for Life builds lifelong habits through activity, goal setting and weekly logs.</p><h3>Grading</h3><p>Participation 60%, assignments 40%.</p>',
      resources: [{ title: 'Physical Activity Guidelines', url: 'https://health.gov/our-work/nutrition-physical-activity/physical-activity-guidelines' }],
    },
    {
      id: 'media', name: 'Digital Media', short: 'Media', teacher: 'Ms. Kim', room: '140',
      day: 'B', slot: 4, color: '#5c940d',
      categories: [{ name: 'Projects', weight: 60 }, { name: 'Exercises', weight: 40 }],
      modules: ['Photo Editing', 'Video Basics'],
      syllabus: '<p>Digital Media covers photography, photo editing and video production.</p><h3>Grading</h3><p>Projects 60%, exercises 40%.</p>',
      resources: [
        { title: 'Photopea (free online editor)', url: 'https://www.photopea.com/' },
        { title: 'Unsplash (free photos)', url: 'https://unsplash.com/' },
      ],
    },
  ];

  /* ---------- Assignments ---------- */
  const assignments = [
    /* ---- AP Calculus AB ---- */
    {
      id: 'calc-1', course: 'calc', module: 'Unit 3: Derivative Rules', title: 'Practice Set 3.4: Product and Quotient Rules',
      type: 'assignment', category: 'Homework', points: 20, due: [-12, '23:59'], submit: ['file'], minutes: 40,
      description: '<p>Complete problems 1–24 (all) from Practice Set 3.4. Show every step.</p>',
      attachments: ['Practice-Set-3.4.pdf'],
      given: { state: 'graded', score: 19, submittedAt: [-12, '21:40'], gradedAt: [-10, '15:10'], feedback: 'Great work. Watch the sign on #18: the quotient rule is low d-high minus high d-low.' },
    },
    {
      id: 'calc-2', course: 'calc', module: 'Unit 3: Derivative Rules', title: 'Unit 3 Test',
      type: 'quiz', category: 'Tests', points: 100, due: [-9, '09:15'], submit: [], minutes: 85,
      description: '<p>In-class test on derivative rules. Calculator allowed on part 2 only.</p>',
      given: { state: 'graded', score: 86, gradedAt: [-6, '16:00'], feedback: 'Solid test. Review implicit differentiation (problems 9–11) before the AP review in spring.' },
    },
    {
      id: 'calc-3', course: 'calc', module: 'Unit 4: Applications of Derivatives', title: 'Practice Set 4.1: Related Rates',
      type: 'assignment', category: 'Homework', points: 20, due: [-2, '23:59'], submit: ['file', 'text'], minutes: 45,
      description: '<p>Complete problems 1–16 from Practice Set 4.1. Draw a labeled diagram for every problem.</p><p>Late work is accepted for 80% credit up to 3 days after the due date.</p>',
      attachments: ['Practice-Set-4.1.pdf'],
    },
    {
      id: 'calc-4', course: 'calc', module: 'Unit 4: Applications of Derivatives', title: 'Practice Set 4.2: Linear Approximation',
      type: 'assignment', category: 'Homework', points: 20, due: [1, '23:59'], submit: ['file'], minutes: 40,
      description: '<p>Complete problems 1–20 from Practice Set 4.2 on paper, then upload clear photos of every page.</p><ul><li>Show the tangent line equation for each problem.</li><li>Round final answers to 3 decimal places.</li></ul>',
      attachments: ['Practice-Set-4.2.pdf', 'Linear-Approximation-Notes.pdf'],
      help: {
        resources: [{ title: 'Video: Linear approximation in 8 minutes', url: 'https://www.khanacademy.org/math/ap-calculus-ab' }],
        faq: [
          { q: 'Do we need to use a calculator?', a: 'Only to check your final answers. Show the approximation by hand.' },
          { q: 'Can I upload one PDF instead of photos?', a: 'Yes, either works as long as every page is readable.' },
        ],
      },
    },
    {
      id: 'calc-5', course: 'calc', module: 'Unit 4: Applications of Derivatives', title: 'Quiz 4.1–4.3',
      type: 'quiz', category: 'Quizzes', points: 30, due: [3, '09:15'], submit: [], minutes: 45,
      description: '<p>In-class quiz on related rates, linear approximation and the Mean Value Theorem. No calculator.</p><p>Study tip: redo the starred problems from Practice Sets 4.1 and 4.2.</p>',
    },
    {
      id: 'calc-6', course: 'calc', module: 'Unit 4: Applications of Derivatives', title: 'Optimization Project',
      type: 'project', category: 'Tests', points: 50, due: [9, '23:59'], submit: ['file', 'url'], minutes: 180,
      steps: ['Pick a real-world optimization problem', 'Write the function and the constraint', 'Solve with derivatives and check the endpoints', 'Make a one-page poster or slide'],
      description: '<p>Find a real situation where something should be maximized or minimized (cost, area, time). Model it, solve it with derivatives, and present it on one page.</p>',
      rubric: [
        { criterion: 'Real-world problem is clear and realistic', points: 10 },
        { criterion: 'Function and constraint are correct', points: 15 },
        { criterion: 'Solution uses derivatives and checks endpoints', points: 15 },
        { criterion: 'Poster is clear and well organized', points: 10 },
      ],
    },
    {
      id: 'calc-7', course: 'calc', module: 'Unit 5: Integrals', title: 'Riemann Sums Guided Notes',
      type: 'assignment', category: 'Homework', points: 10, due: [12, '23:59'], unlock: [6, '07:00'], submit: ['file'], minutes: 30,
      description: '<p>Fill in the guided notes while watching the Unit 5 intro video.</p>',
    },

    /* ---- Honors English 11 ---- */
    {
      id: 'eng-1', course: 'eng', module: 'The Great Gatsby', title: 'Gatsby Ch. 1–3 Reading Check',
      type: 'quiz', category: 'Reading', points: 10, due: [-10, '07:50'], submit: ['text'], minutes: 15,
      description: '<p>Answer the five reading questions in complete sentences.</p>',
      given: { state: 'graded', score: 9, submittedAt: [-11, '22:05'], gradedAt: [-9, '14:30'], feedback: 'Thoughtful answers. Question 4 needed a quote as evidence.' },
    },
    {
      id: 'eng-2', course: 'eng', module: 'The Great Gatsby', title: 'Discussion: Who is the most honest character?',
      type: 'discussion', category: 'Participation', points: 10, due: [0, '23:59'], submit: ['text'], minutes: 25,
      description: '<p>Nick calls himself "one of the few honest people" he has ever known. Do you agree? Choose the character you think is most honest and defend your choice with two quotes.</p><p>Write at least 150 words, then reply to two classmates in class tomorrow.</p>',
    },
    {
      id: 'eng-3', course: 'eng', module: 'Argument Writing', title: 'Argumentative Essay: Final Draft',
      type: 'project', category: 'Essays', points: 100, due: [5, '23:59'], submit: ['file', 'text'], minutes: 240,
      steps: ['Re-read the comments on your rough draft', 'Revise your thesis and outline', 'Rewrite body paragraphs with stronger evidence', 'Proofread and format in MLA'],
      description: '<p>Revise your rough draft into a polished 1,000–1,400 word argumentative essay on your chosen topic.</p><ul><li>Clear, debatable thesis</li><li>At least three credible sources, cited in MLA</li><li>A counterargument and rebuttal</li></ul>',
      attachments: ['Essay-Rubric.pdf', 'MLA-Checklist.pdf'],
      rubric: [
        { criterion: 'Thesis and argument', points: 25 },
        { criterion: 'Evidence and analysis', points: 30 },
        { criterion: 'Counterargument and rebuttal', points: 20 },
        { criterion: 'Organization and style', points: 15 },
        { criterion: 'MLA format and citations', points: 10 },
      ],
      help: {
        resources: [
          { title: 'Purdue OWL: Argumentative essays', url: 'https://owl.purdue.edu/owl/general_writing/academic_writing/essay_writing/argumentative_essays.html' },
          { title: 'Writing center hours: Tue and Thu after school, room 108', url: '' },
        ],
        faq: [
          { q: 'Can I change my topic?', a: 'Only if you talk to Ms. Ortiz before the weekend.' },
          { q: 'Does the Works Cited page count toward the word limit?', a: 'No.' },
        ],
      },
    },
    {
      id: 'eng-4', course: 'eng', module: 'Argument Writing', title: 'Rough Draft Peer Review',
      type: 'assignment', category: 'Participation', points: 20, due: [-1, '23:59'], submit: ['text'], minutes: 30,
      description: '<p>Read your partner’s rough draft and answer the six peer review questions.</p>',
      given: { state: 'submitted', submittedAt: [-1, '20:12'], late: false },
    },
    {
      id: 'eng-5', course: 'eng', module: 'The Great Gatsby', title: 'Gatsby Ch. 7–9 Reading Check',
      type: 'quiz', category: 'Reading', points: 10, due: [2, '07:50'], submit: ['text'], minutes: 20,
      description: '<p>Answer the five reading questions in complete sentences. Due before class starts.</p>',
    },

    /* ---- Chemistry ---- */
    {
      id: 'chem-1', course: 'chem', module: 'Unit 5: Stoichiometry', title: 'Mole Conversions Worksheet',
      type: 'assignment', category: 'Homework', points: 15, due: [-8, '23:59'], submit: ['file'], minutes: 30,
      description: '<p>Complete the mole conversions worksheet and upload a photo.</p>',
      given: { state: 'graded', score: 15, submittedAt: [-8, '19:30'], gradedAt: [-7, '12:00'], feedback: 'Perfect. Your unit labels made every step easy to follow.' },
    },
    {
      id: 'chem-2', course: 'chem', module: 'Unit 5: Stoichiometry', title: 'Lab: Limiting Reactant',
      type: 'lab', category: 'Labs', points: 30, due: [-4, '23:59'], submit: ['file'], minutes: 60,
      description: '<p>Upload your completed lab report, including data table, calculations and conclusion.</p>',
      given: { state: 'submitted', submittedAt: [-3, '08:02'], late: true },
    },
    {
      id: 'chem-3', course: 'chem', module: 'Unit 5: Stoichiometry', title: 'Stoichiometry Practice',
      type: 'assignment', category: 'Homework', points: 15, due: [1, '23:59'], submit: ['file'], minutes: 35,
      description: '<p>Complete the paper worksheet handed out in class, then upload clear photos of both pages.</p>',
      attachments: ['Stoichiometry-Practice.pdf'],
    },
    {
      id: 'chem-4', course: 'chem', module: 'Unit 5: Stoichiometry', title: 'Unit 5 Test Study Guide',
      type: 'assignment', category: 'Homework', points: 20, due: [4, '23:59'], submit: ['file', 'text'], minutes: 60,
      steps: ['Do the vocabulary section', 'Work the practice problems', 'Check answers with the key'],
      description: '<p>Complete the study guide. The answer key will be posted the day before the test.</p>',
      attachments: ['Unit-5-Study-Guide.pdf'],
    },
    {
      id: 'chem-5', course: 'chem', module: 'Unit 6: Gases', title: "Lab: Boyle's Law Pre-Lab",
      type: 'lab', category: 'Labs', points: 10, due: [10, '23:59'], unlock: [7, '07:00'], submit: ['text'], minutes: 20,
      description: '<p>Read the lab procedure and answer the pre-lab questions.</p>',
    },

    /* ---- AI Fundamentals ---- */
    {
      id: 'ai-1', course: 'ai', module: 'Unit 4: How Models Learn', title: 'Training Data Bias Reflection',
      type: 'assignment', category: 'Assignments', points: 20, due: [-6, '23:59'], submit: ['text'], minutes: 30,
      description: '<p>Write a 250-word reflection on how biased training data could affect an AI tool you use.</p>',
      given: { state: 'graded', score: 20, submittedAt: [-6, '18:45'], gradedAt: [-4, '10:20'], feedback: 'Excellent connection to the school example. Clear and specific.' },
    },
    {
      id: 'ai-2', course: 'ai', module: 'Final Project', title: 'Final Project: Problem Statement',
      type: 'project', category: 'Projects', points: 25, due: [-4, '23:59'], submit: ['text'], minutes: 40,
      description: '<p>Describe the problem your team will solve, who has it, and how you will know you solved it.</p>',
      given: { state: 'graded', score: 23, submittedAt: [-4, '21:00'], gradedAt: [-2, '15:45'], feedback: 'Strong problem. Add a measurable success target, such as time saved per task.',
        rubricScores: [9, 10, 4] },
      rubric: [
        { criterion: 'Problem is specific and real', points: 10 },
        { criterion: 'Users are clearly identified', points: 10 },
        { criterion: 'Success is measurable', points: 5 },
      ],
    },
    {
      id: 'ai-3', course: 'ai', module: 'Final Project', title: 'Final Project: Prototype Check-in',
      type: 'project', category: 'Projects', points: 25, due: [3, '23:59'], submit: ['url', 'text'], minutes: 45,
      description: '<p>Share a link to your working prototype and write a short update: what works, what doesn’t yet, and what you will test.</p>',
    },
    {
      id: 'ai-4', course: 'ai', module: 'Final Project', title: 'Final Project: Presentation and Demo',
      type: 'project', category: 'Projects', points: 100, due: [9, '23:59'], submit: ['file', 'url'], minutes: 300,
      steps: ['Finish the prototype features', 'Run classmate testing', 'Make slides with before-and-after results', 'Rehearse the demo twice'],
      description: '<p>Present your product: the problem, your solution, a live demo and your testing results. 8–10 minutes per team.</p>',
      rubric: [
        { criterion: 'Problem and users', points: 20 },
        { criterion: 'Working prototype', points: 35 },
        { criterion: 'Testing results', points: 25 },
        { criterion: 'Presentation quality', points: 20 },
      ],
    },
    {
      id: 'ai-5', course: 'ai', module: 'Unit 4: How Models Learn', title: 'Neural Network Playground Activity',
      type: 'assignment', category: 'Assignments', points: 15, due: [1, '23:59'], submit: ['text'], minutes: 30,
      description: '<p>Use TensorFlow Playground to train a network on the spiral dataset. Describe which settings made it learn and why.</p>',
    },

    /* ---- AP U.S. History ---- */
    {
      id: 'apush-1', course: 'apush', module: 'Period 6: 1865–1898', title: 'Gilded Age DBQ Outline',
      type: 'assignment', category: 'Writing', points: 25, due: [-7, '23:59'], submit: ['file', 'text'], minutes: 50,
      description: '<p>Outline a DBQ response using at least four of the seven documents.</p>',
      given: { state: 'graded', score: 21, submittedAt: [-7, '22:30'], gradedAt: [-5, '13:15'], feedback: 'Good use of documents. Your thesis needs a clearer line of reasoning.' },
    },
    {
      id: 'apush-6', course: 'apush', module: 'Period 6: 1865\u20131898', title: 'Chapter 16 Reading Notes',
      type: 'assignment', category: 'Homework', points: 10, due: [-15, '23:59'], submit: ['file', 'text'], minutes: 40,
      description: '<p>Cornell notes on Chapter 16. Upload a photo or type them.</p>',
      given: { state: 'graded', score: 9, submittedAt: [-15, '21:10'], gradedAt: [-13, '12:00'], feedback: 'Good summaries. Add more questions in the left column.' },
    },
    {
      id: 'apush-7', course: 'apush', module: 'Period 6: 1865\u20131898', title: 'Chapter 17 Reading Notes',
      type: 'assignment', category: 'Homework', points: 10, due: [-11, '23:59'], submit: ['file', 'text'], minutes: 40,
      description: '<p>Cornell notes on Chapter 17. Upload a photo or type them.</p>',
      given: { state: 'graded', score: 10, submittedAt: [-11, '20:40'], gradedAt: [-9, '12:00'], feedback: 'Complete and well organized.' },
    },
    {
      id: 'apush-2', course: 'apush', module: 'Period 6: 1865–1898', title: 'Chapter 18 Reading Notes',
      type: 'assignment', category: 'Homework', points: 10, due: [-1, '23:59'], submit: ['file', 'text'], minutes: 40,
      description: '<p>Cornell notes on Chapter 18. Upload a photo or type them.</p>',
    },
    {
      id: 'apush-3', course: 'apush', module: 'Period 7: 1890–1945', title: 'Progressive Era SAQ Practice',
      type: 'assignment', category: 'Writing', points: 15, due: [2, '23:59'], submit: ['text'], minutes: 30,
      description: '<p>Answer the short-answer question in three parts (A, B, C), one paragraph each.</p>',
    },
    {
      id: 'apush-4', course: 'apush', module: 'Period 6: 1865–1898', title: 'Period 6 Test',
      type: 'quiz', category: 'Tests', points: 100, due: [6, '09:15'], submit: [], minutes: 90,
      description: '<p>In-class test: 40 multiple choice questions and one LEQ.</p>',
    },
    {
      id: 'apush-5', course: 'apush', module: 'Period 7: 1890–1945', title: 'Chapter 19 Reading Notes',
      type: 'assignment', category: 'Homework', points: 10, due: [4, '23:59'], submit: ['file', 'text'], minutes: 40,
      description: '<p>Cornell notes on Chapter 19. Upload a photo or type them.</p>',
    },

    /* ---- Band 3 Wind Ensemble ----
       'log' submissions are practice logs (rowe/practice-log.js).
       log.requireDescription: the teacher wants a description on every entry. */
    {
      id: 'band-1', course: 'band', module: 'Winter Concert', title: 'Playing Test: Concert Scales',
      type: 'assignment', category: 'Playing Tests', points: 20, due: [-6, '23:59'], submit: ['file'], minutes: 20,
      description: '<p>Record your concert B♭, E♭ and F scales, two octaves where your range allows. Upload the recording.</p>',
      given: { state: 'graded', score: 18, submittedAt: [-7, '19:05'], gradedAt: [-5, '13:40'], feedback: 'Nice tone. Keep the tempo steady on the way down.' },
    },
    {
      id: 'band-2', course: 'band', module: 'Winter Concert', title: 'Winter Concert',
      type: 'assignment', category: 'Performances', points: 50, due: [-2, '19:00'], submit: [], minutes: 120,
      description: '<p>Winter concert in the auditorium. Call time is 6:15 PM in concert black.</p>',
      given: { state: 'graded', score: 50, gradedAt: [-1, '09:00'], feedback: 'Fantastic concert. Great balance in the chorale.' },
    },
    {
      id: 'band-3', course: 'band', module: 'Practice Logs', title: 'Practice log',
      type: 'assignment', category: 'Practice', points: 20, due: ['2026-12-20', '23:59'], submit: ['log'], minutes: 10,
      log: { requireDescription: true, goalMinutes: 120 },
      description: '<p>Log your home practice through December 20. Add an entry each time you practice: how many minutes, and what you worked on (scales, concert music, etudes, long tones).</p><p>Aim for at least 120 minutes a week. Turn the log in when you are done.</p>',
    },
    {
      id: 'band-4', course: 'band', module: 'Winter Concert', title: 'Concert Reflection',
      type: 'assignment', category: 'Performances', points: 10, due: [3, '23:59'], submit: ['text', 'file'], minutes: 20,
      description: '<p>Write a short reflection on the winter concert: one thing the band did well and one thing to improve next semester. You can also upload your notes as a PDF, image or Markdown file.</p>',
    },

    /* ---- Fitness for Life ---- */
    {
      id: 'fit-1', course: 'fit', module: 'Personal Fitness Plan', title: 'Weekly Activity Log #12',
      type: 'assignment', category: 'Assignments', points: 10, due: [0, '23:59'], submit: ['log'], minutes: 10,
      log: { requireDescription: false, goalMinutes: 150 },
      description: '<p>Log at least 150 minutes of activity for the week. A note about what you did is optional.</p>',
    },
    {
      id: 'fit-2', course: 'fit', module: 'Personal Fitness Plan', title: 'Weekly Activity Log #11',
      type: 'assignment', category: 'Assignments', points: 10, due: [-7, '23:59'], submit: ['file', 'text'], minutes: 10,
      description: '<p>Log at least 150 minutes of activity for the week.</p>',
      given: { state: 'graded', score: 10, submittedAt: [-7, '16:00'], gradedAt: [-6, '08:30'], feedback: 'Nice consistency this week.' },
    },
    {
      id: 'fit-3', course: 'fit', module: 'Personal Fitness Plan', title: 'Fitness Plan Goals',
      type: 'assignment', category: 'Assignments', points: 20, due: [6, '23:59'], submit: ['text'], minutes: 30,
      description: '<p>Write three SMART fitness goals for next semester and how you will track them.</p>',
    },

    /* ---- Digital Media ---- */
    {
      id: 'media-1', course: 'media', module: 'Photo Editing', title: 'Layer Masks Exercise',
      type: 'assignment', category: 'Exercises', points: 20, due: [-3, '23:59'], submit: ['file'], minutes: 45,
      description: '<p>Combine two photos using layer masks. Export as JPG.</p>',
      given: { state: 'graded', score: 17, submittedAt: [-3, '20:30'], gradedAt: [-1, '14:00'], feedback: 'Clean masking on the edges. The lighting on the two photos doesn’t quite match yet.' },
    },
    {
      id: 'media-2', course: 'media', module: 'Photo Editing', title: 'Photo Story Project',
      type: 'project', category: 'Projects', points: 50, due: [7, '23:59'], submit: ['file', 'url'], minutes: 150,
      steps: ['Plan five shots that tell a story', 'Take the photos', 'Edit with layer masks and color grading', 'Export and write captions'],
      description: '<p>Tell a story in five edited photos with a one-sentence caption each.</p>',
      rubric: [
        { criterion: 'Story is clear across five photos', points: 15 },
        { criterion: 'Editing technique', points: 20 },
        { criterion: 'Captions', points: 5 },
        { criterion: 'Composition', points: 10 },
      ],
    },
    {
      id: 'media-3', course: 'media', module: 'Video Basics', title: 'Video Storyboard',
      type: 'assignment', category: 'Exercises', points: 20, due: [11, '23:59'], unlock: [2, '07:00'], submit: ['file'], minutes: 45,
      description: '<p>Sketch a 12-frame storyboard for a 30-second video.</p>',
    },
    {
      id: 'media-4', course: 'media', module: 'Photo Editing', title: 'Color Grading Exercise',
      type: 'assignment', category: 'Exercises', points: 20, due: [4, '23:59'], submit: ['file'], minutes: 45,
      description: '<p>Color grade the provided photo three ways: warm, cool and cinematic. Export all three.</p>',
      attachments: ['color-grading-source.jpg'],
    },
  ];

  /* ---------- Announcements ---------- */
  const announcements = [
    { id: 'an-1', course: 'calc', title: 'Quiz moved to later this week', body: 'Quiz 4.1–4.3 is moved back one class to give everyone time to finish Practice Set 4.2.', posted: [-1, '15:30'] },
    { id: 'an-2', course: 'eng', title: 'Essay rubric posted', body: 'The final draft rubric is attached to the assignment. Bring a printed copy of your rough draft on Thursday.', posted: [-2, '12:10'] },
    { id: 'an-3', course: 'ai', title: 'Final project rubric and demo order', body: 'Demo order is posted in class. Every team should test with at least five classmates before presenting.', posted: [-1, '09:00'] },
    { id: 'an-4', course: 'chem', title: 'Bring goggles tomorrow', body: 'We start the gas laws lab next class. Goggles and closed-toe shoes are required.', posted: [0, '07:30'] },
    { id: 'an-5', course: 'apush', title: 'Test review session', body: 'Review session for the Period 6 test is in room 231 after school on Wednesday.', posted: [-2, '14:00'] },
    { id: 'an-6', course: 'band', title: 'Practice logs are in Capstone now', body: 'Log your practice right from the app. Every entry needs minutes and a short note about what you worked on.', posted: [-3, '10:00'] },
    { id: 'an-7', course: 'media', title: 'Cameras available for checkout', body: 'Two DSLR cameras can be checked out overnight for the photo story project.', posted: [-4, '13:20'] },
    { id: 'an-8', course: 'fit', title: 'Outdoor unit next week', body: 'Dress for cold weather. We will walk the track if there is no snow.', posted: [-5, '08:00'] },
  ];

  App.data = { student, bell, courses, assignments, announcements };

  /* =====================================================================
     HELPERS (App.db) — questions everyone asks about the data
     ===================================================================== */
  const dayTypeCache = {};

  App.db = {
    /* Turn [days, 'HH:MM'] into a real Date.
       [ '2026-12-20', '23:59' ] (a fixed date) works too. */
    when(rel) {
      if (!rel) return null;
      let d;
      if (typeof rel[0] === 'string') d = App.utils.parseIso(rel[0]);
      else {
        d = new Date();
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() + rel[0]);
      }
      const [h, m] = (rel[1] || '00:00').split(':').map(Number);
      d.setHours(h, m, 0, 0);
      return d;
    },
    dueDate(a) {
      return App.db.when(a.due);
    },
    unlockDate(a) {
      return App.db.when(a.unlock);
    },

    course(id) {
      return courses.find((c) => c.id === id) || null;
    },
    assignment(id) {
      return assignments.find((a) => a.id === id) || null;
    },
    assignmentsFor(courseId) {
      return assignments.filter((a) => a.course === courseId);
    },
    announcementsFor(courseId) {
      return announcements.filter((n) => !courseId || n.course === courseId);
    },

    /* Course color, using the student's custom color if they picked one. */
    courseColor(id) {
      const s = App.store ? App.store.get('settings') : null;
      if (s && s.courseColors && s.courseColors[id]) return s.courseColors[id];
      const c = App.db.course(id);
      return c ? c.color : '#888888';
    },

    /* Period number: A day = slot 1-4, B day = slot 5-8.
       Every-day classes (day 'A/B', added by the student) keep their own number, like 0. */
    period(course) {
      if (course.day === 'A/B') return course.slot;
      return course.day === 'A' ? course.slot : course.slot + 4;
    },

    /* Is this date an A day, a B day, or no school?
       Returns { type: 'A' | 'B' | null, label: 'A day' | 'Weekend' | 'Winter break' } */
    dayType(date) {
      const key = App.utils.isoDate(date);
      if (dayTypeCache[key]) return dayTypeCache[key];
      let result;
      const dow = date.getDay();
      const holiday = bell.noSchool.find((h) => key >= h.start && key <= h.end);
      if (dow === 0 || dow === 6) result = { type: null, label: 'Weekend' };
      else if (holiday) result = { type: null, label: holiday.name };
      else if (key < bell.abStart) result = { type: null, label: 'No school' };
      else {
        // count school days from the first day of school
        let count = 0;
        const d = App.utils.parseIso(bell.abStart);
        while (App.utils.isoDate(d) < key) {
          const k = App.utils.isoDate(d);
          const wd = d.getDay();
          const off = bell.noSchool.some((h) => k >= h.start && k <= h.end);
          if (wd !== 0 && wd !== 6 && !off) count++;
          d.setDate(d.getDate() + 1);
        }
        const type = count % 2 === 0 ? 'A' : 'B';
        result = { type, label: type + ' day' };
      }
      dayTypeCache[key] = result;
      return result;
    },

    /* The classes and times for a date: [{ start, end, label, course }] */
    scheduleFor(date) {
      const { type } = App.db.dayType(date);
      if (!type) return [];
      const regular = bell.slots.map((s) => {
        if (s.slot === 'lunch') return { start: s.start, end: s.end, label: 'Lunch', course: null };
        const course = courses.find((c) => c.day === type && c.slot === s.slot);
        return {
          start: s.start,
          end: s.end,
          label: 'Period ' + (type === 'A' ? s.slot : s.slot + 4),
          course,
        };
      });
      // Every-day classes (like Period 0 jazz band) happen on A and B days
      const daily = courses
        .filter((c) => c.day === 'A/B' && c.start && c.end)
        .map((c) => ({ start: c.start, end: c.end, label: 'Period ' + c.slot, course: c, daily: true }));
      return daily.concat(regular).sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
    },

    /* Weighted course grade from graded work. Missing work counts as 0.
       Returns { percent, letter, categories: [{ name, weight, percent }] }
       whatIf (optional) = { [assignmentId]: number | 'EX' } for theoretical
       grades: a number replaces the score, 'EX' leaves the assignment out. */
    courseGrade(courseId, whatIf) {
      const course = App.db.course(courseId);
      const cats = course.categories.map((cat) => {
        let earned = 0;
        let possible = 0;
        App.db.assignmentsFor(courseId)
          .filter((a) => a.category === cat.name)
          .forEach((a) => {
            const st = App.utils.statusOf(a);
            const w = whatIf ? whatIf[a.id] : undefined;
            if (w === 'EX') return;
            if (typeof w === 'number') {
              earned += w;
              possible += a.points;
            } else if (st === 'graded') {
              earned += a.given.score;
              possible += a.points;
            } else if (st === 'missing') {
              possible += a.points;
            }
          });
        return { name: cat.name, weight: cat.weight, percent: possible ? (earned / possible) * 100 : null };
      });
      const used = cats.filter((c) => c.percent !== null);
      const totalWeight = used.reduce((s, c) => s + c.weight, 0);
      const percent = totalWeight ? used.reduce((s, c) => s + c.percent * c.weight, 0) / totalWeight : null;
      return { percent, letter: App.utils.letter(percent), categories: cats };
    },
  };
})();
