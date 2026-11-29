import '../test-support/env.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import express from 'express';
import { catalogFixture, mockContent } from '../test-support/content.js';
const { CITIES, CITY_NAMES, SUBJECT_PAGES, LEVELS, LEVEL_LABELS, CLASSES, levelForClass, subjectsForLevel, BOARDS, SUBJECTS } = catalogFixture;
import { tutorProfileSchema } from '../src/routes/auth.js';
import { liveTutorFilter, applyCityFilter, locationRegex } from '../src/utils/visibility.js';
import { Tutor, Requirement, Application, User } from '../src/models/index.js';
import tutorRoutes from '../src/routes/tutors.js';
import requirementRoutes from '../src/routes/requirements.js';
import demoRoutes from '../src/routes/demos.js';
import { signToken } from '../src/middleware/auth.js';
import { recomputeStatus, publicTutor } from '../src/utils/helpers.js';

test('Tricity catalogue is shared across UI, API, validation and SEO', () => {
  assert.deepEqual(CITY_NAMES, ['Chandigarh', 'Panchkula', 'Mohali']);
  assert.equal(new Set(SUBJECT_PAGES.map((s) => s.slug)).size, SUBJECT_PAGES.length);
  assert.equal(new Set(SUBJECTS).size, SUBJECTS.length);
  assert.ok(!BOARDS.includes('UP Board'));
  for (const city of CITIES) {
    assert.ok(city.areas.length >= 40, `${city.name} locality coverage`);
    assert.equal(new Set(city.areas).size, city.areas.length);
    assert.ok(city.intro);
  }
  for (const subject of SUBJECT_PAGES) {
    assert.ok(subject.levels.length && subject.levels.every((level) => LEVELS.includes(level)));
    assert.ok(subject.category && subject.blurb && subject.topics.length);
  }
  for (const name of ['Mathematics', 'Science', 'History', 'Geography', 'Political Science', 'Business Studies', 'Information Technology', 'Yoga', 'Music', 'Singing', 'Dance', 'Guitar', 'Keyboard', 'Drawing and Painting', 'Career guidance']) {
    assert.ok(SUBJECTS.includes(name), name);
  }
});

test('preschool, college, activities and guidance map to the correct levels', () => {
  for (const name of ['LKG', 'UKG', 'KG', 'Class 5']) assert.equal(levelForClass(name), 'found');
  assert.equal(levelForClass('Class 8'), 'middle');
  assert.equal(levelForClass('Class 12'), 'senior');
  assert.equal(levelForClass('JEE dropper'), 'comp');
  assert.equal(levelForClass('College / University'), 'college');
  assert.equal(levelForClass('Activities / All ages'), 'activities');
  assert.equal(levelForClass('Career / Academic guidance'), 'guidance');
  for (const name of CLASSES) assert.ok(LEVEL_LABELS[levelForClass(name)], name);
  assert.ok(subjectsForLevel('college').some((s) => s.name === 'Engineering subjects'));
  assert.ok(subjectsForLevel('activities').some((s) => s.name === 'Yoga'));
  assert.ok(!subjectsForLevel('found').some((s) => s.name === 'Engineering subjects'));
});

test('profiles accept new learning stages and restrict new registrations to Tricity', async () => {
  const profile = { qualification: 'Certified instructor', city: 'Mohali', pincode: '160062', subjects: ['Yoga'], levels: ['activities'], boards: ['Not applicable'] };
  assert.ok(tutorProfileSchema(catalogFixture).safeParse(profile).success);
  assert.ok(!tutorProfileSchema(catalogFixture).safeParse({ ...profile, city: 'Lucknow' }).success);
  const tutor = new Tutor({ ...profile, user: '507f1f77bcf86cd799439011' });
  await tutor.validate();
  const requirement = new Requirement({ parent: tutor.user, studentClass: 'College / University', level: 'college', board: 'College / University', subjects: ['Statistics'], city: 'Chandigarh', pincode: '160014', budget: 3000 });
  await requirement.validate();
});

test('public tutor filter requires actual verification, approved fee, local city and real profiles', async (t) => {
  mockContent(t);
  assert.deepEqual(await liveTutorFilter(), { status: 'active', aadhaarStatus: 'verified', feePaid: true, city: { $in: CITY_NAMES }, isSample: { $ne: true } });
  assert.equal((await applyCityFilter(await liveTutorFilter(), 'mohali')).city, 'Mohali');
  assert.deepEqual((await applyCityFilter(await liveTutorFilter(), 'Lucknow')).city, { $in: [] });
  const tutor = { feePaid: true, aadhaarStatus: 'pending', status: 'payment_pending' };
  assert.equal(recomputeStatus(tutor), 'under_review');
  assert.equal(publicTutor(tutor).aadhaarVerified, false);
  tutor.aadhaarStatus = 'verified';
  assert.equal(recomputeStatus(tutor), 'active');
  assert.equal(publicTutor(tutor).aadhaarVerified, true);
});

test('numbered sector and phase searches do not match different sector numbers', () => {
  assert.ok(locationRegex('Sector 2').test('Sector 2, Block A'));
  assert.ok(locationRegex('Sector-20').test('Sector 20'));
  assert.ok(!locationRegex('Sector 2').test('Sector 20'));
  assert.ok(!locationRegex('Phase 1').test('Phase 11'));
  assert.ok(locationRegex('Phase 3B2').test('Phase 3B2'));
  assert.ok(locationRegex('Aerocity').test('Aerocity, Block A'));
  assert.ok(!locationRegex('.*').test('Sector 20'));
});

test('public APIs enforce city, verification and sample restrictions; unverified tutors cannot apply', async (t) => {
  mockContent(t);
  const user = { _id: '507f1f77bcf86cd799439010', role: 'parent', isBlocked: false };
  const unverified = { _id: '507f1f77bcf86cd799439011', status: 'active', aadhaarStatus: 'pending', feePaid: true, city: 'Chandigarh', isSample: false };
  const seen = [];
  const query = (value) => {
    const result = Promise.resolve(value);
    for (const method of ['populate', 'sort', 'skip', 'limit']) result[method] = () => result;
    return result;
  };
  t.mock.method(User, 'findById', async () => user);
  t.mock.method(Tutor, 'find', (filter) => { seen.push(filter); return query([]); });
  t.mock.method(Tutor, 'countDocuments', async () => 0);
  t.mock.method(Tutor, 'findOne', (filter) => { seen.push(filter); return query(filter.user ? unverified : null); });
  t.mock.method(Requirement, 'find', (filter) => { seen.push(filter); return query([]); });
  t.mock.method(Requirement, 'countDocuments', async () => 0);
  t.mock.method(Application, 'aggregate', async () => []);
  const app = express();
  app.use(express.json());
  app.use('/tutors', tutorRoutes);
  app.use('/requirements', requirementRoutes);
  app.use('/demos', demoRoutes);
  app.use((error, _req, res, _next) => res.status(error.status || 500).json({ error: error.message }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(base + '/tutors?city=Panchkula&q=Sector%2020')).status, 200);
  assert.equal(seen[0].city, 'Panchkula');
  assert.equal(seen[0].aadhaarStatus, 'verified');
  assert.equal(seen[0].feePaid, true);
  assert.equal(seen[0].isSample.$ne, true);
  assert.ok(!seen[0].$or[1].area.test('Sector 200'));
  assert.equal((await fetch(base + '/requirements/feed?city=Mohali')).status, 200);
  assert.equal(seen[1].city, 'Mohali');
  assert.equal(seen[1].isSample.$ne, true);
  assert.equal((await fetch(base + `/tutors/${unverified._id}`)).status, 404);
  assert.equal(seen[2].aadhaarStatus, 'verified');
  const demo = await fetch(base + '/demos', { method: 'POST', headers: { Authorization: `Bearer ${signToken(user)}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ tutorId: unverified._id, studentClass: 'Class 10', subject: 'Physics' }) });
  assert.equal(demo.status, 404);
  assert.equal(seen[3].aadhaarStatus, 'verified');
  user.role = 'tutor';
  const application = await fetch(base + '/requirements/507f1f77bcf86cd799439012/apply', { method: 'POST', headers: { Authorization: `Bearer ${signToken(user)}`, 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(application.status, 403);
});
