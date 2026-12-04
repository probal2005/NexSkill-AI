import type { Resource } from './learning';

export const resources: Resource[] = [
  { id: 'python-course', skill: 'python', kind: 'Course', title: 'CS50’s Introduction to Programming with Python', publisher: 'Harvard CS50', url: 'https://cs50.harvard.edu/python/', access: 'Free course materials' },
  { id: 'sql-course', skill: 'sql', kind: 'Course', title: 'CS50’s Introduction to Databases with SQL', publisher: 'Harvard CS50', url: 'https://cs50.harvard.edu/sql/', access: 'Free course materials' },
  { id: 'python-certificate', skill: 'python', kind: 'Certificate', title: 'CS50 Python certificate requirements', publisher: 'Harvard CS50', url: 'https://cs50.harvard.edu/python/certificate/', access: 'Free CS50 certificate after meeting requirements. edX verified certificate is separate.' },
  { id: 'sql-certificate', skill: 'sql', kind: 'Certificate', title: 'CS50 SQL certificate requirements', publisher: 'Harvard CS50', url: 'https://cs50.harvard.edu/sql/certificate/', access: 'Free CS50 certificate after meeting requirements. edX verified certificate is separate.' },
  { id: 'python-video', skill: 'python', kind: 'Video', title: 'CS50 Python lecture playlist', publisher: 'Harvard CS50', url: 'https://www.youtube.com/playlist?list=PLhQjrBD2T3817j24-GogXmWqO5Q5vYy0V', access: 'YouTube playlist linked by the course' },
  { id: 'sql-video', skill: 'sql', kind: 'Video', title: 'CS50 SQL lecture playlist', publisher: 'Harvard CS50', url: 'https://www.youtube.com/playlist?list=PLhQjrBD2T382v1MBjNOhPu9SiJ1fsD4C0', access: 'YouTube playlist linked by the course' },
  { id: 'react-course', skill: 'react', kind: 'Course', title: 'Learn React', publisher: 'React', url: 'https://react.dev/learn', access: 'Free official tutorials and exercises' },
  { id: 'javascript-guide', skill: 'javascript', kind: 'Guide', title: 'JavaScript Guide', publisher: 'MDN', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide', access: 'Free documentation' },
  { id: 'ml-course', skill: 'ml', kind: 'Course', title: 'Intro to Machine Learning', publisher: 'Kaggle', url: 'https://www.kaggle.com/learn/intro-to-machine-learning', access: 'Free course. An account may be required for interactive exercises.' },
];
