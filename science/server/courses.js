// Every course the app can teach. Add another grade here once its content folder exists.
import { course as grade4, questionsFor as grade4Questions } from '../content/grade4/index.js';
const courses = { grade4: { ...grade4, questionsFor: grade4Questions } };
export const courseOf = cls => courses[cls.course];
