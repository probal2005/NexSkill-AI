export const quizzes = [
  { id: 'javascript', title: 'JavaScript', questions: [
    { prompt: 'Which array method transforms every item and returns a new array?', options: ['filter()', 'map()', 'find()'], answer: 1, explanation: 'map() applies the callback to each element and returns a new array of results.' },
    { prompt: 'What does calling an async function return?', options: ['A Promise', 'A timer ID', 'Its resolved value immediately'], answer: 0, explanation: 'An async function always returns a Promise, even when it returns a plain value.' },
    { prompt: 'Which operator compares values without type coercion?', options: ['=', '==', '==='], answer: 2, explanation: 'Strict equality (===) compares values without converting their types.' },
  ] },
  { id: 'python', title: 'Python', questions: [
    { prompt: 'Which built-in collection represents a set of distinct values?', options: ['list', 'tuple', 'set'], answer: 2, explanation: 'A set stores distinct hashable values.' },
    { prompt: 'What does range(3) produce when iterated?', options: ['0, 1, 2', '1, 2, 3', '0, 1, 2, 3'], answer: 0, explanation: 'range stops before its upper bound and defaults to starting at zero.' },
    { prompt: 'Which syntax creates a dictionary?', options: ['[1, 2]', '{"name": "Ada"}', '(1, 2)'], answer: 1, explanation: 'A dictionary contains key-value pairs.' },
  ] },
  { id: 'sql', title: 'SQL', questions: [
    { prompt: 'Which clause filters rows before grouping?', options: ['WHERE', 'HAVING', 'ORDER BY'], answer: 0, explanation: 'WHERE filters individual rows before aggregation. HAVING filters groups.' },
    { prompt: 'Which join keeps every row from the left table?', options: ['INNER JOIN', 'LEFT JOIN', 'CROSS JOIN'], answer: 1, explanation: 'LEFT JOIN keeps unmatched left rows and fills right-side columns with NULL.' },
    { prompt: 'Which expression counts all rows in a group?', options: ['SUM(*)', 'MAX(*)', 'COUNT(*)'], answer: 2, explanation: 'COUNT(*) counts every row, including rows with NULL column values.' },
  ] },
];

export const projects = [
  { id: 'reading-log', title: 'Build a reading log', career: 'full-stack-developer', brief: 'Create a searchable reading log that persists entries and works on a phone.', milestones: [
    { title: 'Define the data model', criteria: 'Document the fields for an entry and the rules for missing or invalid data.' },
    { title: 'Build the interface', criteria: 'Add, edit, and filter entries with a keyboard-accessible form and an empty state.' },
    { title: 'Test persistence and publish evidence', criteria: 'Verify entries survive a reload and document setup, example data, and test coverage.' },
  ] },
  { id: 'model-evaluation', title: 'Compare two classifiers', career: 'ai-ml-engineer', brief: 'Use a public dataset to compare a baseline model with a second classifier.', milestones: [
    { title: 'Document the dataset', criteria: 'Link the source and record the target variable, data quality issues, and intended use.' },
    { title: 'Train and compare', criteria: 'Use one fixed split, a reproducible seed, and the same evaluation metrics.' },
    { title: 'Report results', criteria: 'Publish the reproducible notebook, metrics, and limitations.' },
  ] },
  { id: 'dataset-report', title: 'Write a dataset report', career: 'data-scientist', brief: 'Answer a practical question with a public dataset and a reproducible analysis.', milestones: [
    { title: 'Frame the question', criteria: 'Identify the decision, source, dataset license, and metric.' },
    { title: 'Prepare and validate the data', criteria: 'Check duplicates and missing values and document transformations.' },
    { title: 'Publish the findings', criteria: 'Provide a chart, underlying calculations, and a brief explanation of uncertainty.' },
  ] },
  { id: 'accessible-directory', title: 'Build an accessible directory', career: 'frontend-developer', brief: 'Create a responsive directory with search and filters.', milestones: [
    { title: 'Design the interaction', criteria: 'Specify search, filters, empty states, and mobile navigation.' },
    { title: 'Implement and test', criteria: 'Verify keyboard operation and usable layout at narrow widths.' },
    { title: 'Document evidence', criteria: 'Link the implementation and record manual accessibility checks.' },
  ] },
  { id: 'release-simulation', title: 'Release readiness simulation', career: 'full-stack-developer', brief: 'Simulated team brief. Prepare a reliable release for a small application and document your handoff.', milestones: [
    { title: 'Triage the release', criteria: 'Identify release risks, assign priority, and write an acceptance checklist.' },
    { title: 'Run a simulated launch', criteria: 'Record smoke-test results and write a rollback decision with a clear trigger.' },
    { title: 'Write the handoff', criteria: 'Publish a short release note, incident summary, and follow-up checklist.' },
  ] },
];

export function gradeQuiz(questions: typeof quizzes[number]['questions'], answers: Record<number, number>) {
  return questions.reduce((score, question, index) => score + Number(question.answer === answers[index]), 0);
}
