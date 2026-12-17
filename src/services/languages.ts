/** Languages a course can be taught in. Kept in step with CourseLanguage in the backend's schemas.py. */
export const COURSE_LANGUAGES = ['English', 'Tamil', 'Hindi', 'Malayalam', 'Telugu', 'Kannada', 'Bengali', 'Marathi', 'Gujarati'] as const;
export type CourseLanguage = (typeof COURSE_LANGUAGES)[number];
