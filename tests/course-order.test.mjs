import assert from 'node:assert/strict';
import test from 'node:test';
import { WorkspaceStore } from '../src/modules/workspace/store.js';

test('ein neuer Kurs steht auch nach einer Löschung am Ende', () => {
  const store = new WorkspaceStore();
  const yearId = store.getActiveSchoolYear().id;
  const [firstId] = ['Kurs A', 'Kurs B', 'Kurs Z'].map((name) => store.createCourse(yearId, name));
  store.deleteCourse(firstId);

  store.createCourse(yearId, 'Kurs C');

  const courses = store.listCourses(yearId);
  assert.deepEqual(courses.map((course) => course.name), ['Kurs B', 'Kurs Z', 'Kurs C']);
  assert.equal(new Set(courses.map((course) => course.sortOrder)).size, courses.length);
});
