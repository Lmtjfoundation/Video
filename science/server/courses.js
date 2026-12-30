// Every course the app can teach. Add another grade here once its content folder exists.
import { course as grade3 } from '../content/grade3/index.js';
import { course as grade4 } from '../content/grade4/index.js';
import { course as grade5 } from '../content/grade5/index.js';
const courses = { grade3, grade4, grade5 };
export const courseOf = cls => (Object.hasOwn(courses, cls.course) ? courses[cls.course] : undefined);
export const courseList = Object.values(courses).map(c => ({ id: c.id, title: c.title, label: c.label, modules: c.modules.length }));
