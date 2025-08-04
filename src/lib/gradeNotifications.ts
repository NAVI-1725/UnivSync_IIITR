import { sendNotification } from './notifications';

export const notifyGradeAdded = async (
  studentId: string,
  courseName: string,
  courseCode: string,
  grade: string,
  facultyName: string
) => {
  await sendNotification({
    userId: studentId,
    title: 'New Grade Added',
    message: `Your grade for ${courseName} (${courseCode}) has been added: ${grade}`,
    type: 'success',
    actionUrl: '/student/grades',
    sendEmail: true,
    emailSubject: 'New Grade Added',
    emailContent: `Your grade for ${courseName} (${courseCode}) has been added by ${facultyName}. Grade: ${grade}. Please login to view complete details.`
  });
};

export const notifyGradeUpdated = async (
  studentId: string,
  courseName: string,
  courseCode: string,
  previousGrade: string,
  newGrade: string,
  facultyName: string
) => {
  await sendNotification({
    userId: studentId,
    title: 'Grade Updated',
    message: `Your grade for ${courseName} (${courseCode}) has been updated from ${previousGrade} to ${newGrade}`,
    type: 'info',
    actionUrl: '/student/grades',
    sendEmail: true,
    emailSubject: 'Grade Updated',
    emailContent: `Your grade for ${courseName} (${courseCode}) has been updated by ${facultyName}. Previous Grade: ${previousGrade}, New Grade: ${newGrade}. Please login to view complete details.`
  });
};

export const notifyGradeFinalized = async (
  studentId: string,
  courseName: string,
  courseCode: string,
  grade: string
) => {
  await sendNotification({
    userId: studentId,
    title: 'Grade Finalized',
    message: `Your final grade for ${courseName} (${courseCode}) is ${grade}`,
    type: 'success',
    actionUrl: '/student/grades',
    sendEmail: true,
    emailSubject: 'Final Grade Published',
    emailContent: `Your final grade for ${courseName} (${courseCode}) has been published: ${grade}. This grade is now official and final.`
  });
};

export const notifyFAGradeAdded = async (
  faId: string,
  studentName: string,
  courseName: string,
  courseCode: string,
  grade: string
) => {
  await sendNotification({
    userId: faId,
    title: 'Student Grade Added',
    message: `Grade added for ${studentName} in ${courseName} (${courseCode}): ${grade}`,
    type: 'info',
    actionUrl: '/faculty/grade-management',
    sendEmail: false
  });
};

export const notifyHODGradeAdded = async (
  hodId: string,
  studentName: string,
  courseName: string,
  courseCode: string,
  grade: string,
  facultyName: string
) => {
  await sendNotification({
    userId: hodId,
    title: 'Grade Added in Department',
    message: `${facultyName} added grade for ${studentName} in ${courseName} (${courseCode}): ${grade}`,
    type: 'info',
    actionUrl: '/faculty/grade-management',
    sendEmail: false
  });
};