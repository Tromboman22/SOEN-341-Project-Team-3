import test from 'node:test';
import assert from 'node:assert/strict';
import JobPosting from '../models/JobPosting.js';
import { listOpenJobs, getJob } from '../controllers/jobController.js';
import { mockRes } from './helpers.js';

const id = '507f1f77bcf86cd799439011';
const originalFind = JobPosting.find;
const originalFindOne = JobPosting.findOne;

test.afterEach(() => {
    JobPosting.find = originalFind;
    JobPosting.findOne = originalFindOne;
});

// Capture the query sent to MongoDB without connecting to a real database.
async function searchJobs(query, jobs = []) {
    let filter, order;
    JobPosting.find = (value) => {
        filter = value;
        return { sort: async (value) => { order = value; return jobs; } };
    };
    const res = mockRes();
    await listOpenJobs({ query }, res);
    return { filter, order, res };
}

test('Job search returns open jobs sorted by newest first', async () => {
    const jobs = [{ title: 'Developer' }];
    const { filter, order, res } = await searchJobs({}, jobs);
    assert.deepEqual(filter, { status: 'open' });
    assert.deepEqual(order, { createdAt: -1 });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.jobs, jobs);
});

for (const field of ['title', 'company', 'location', 'description', 'requirements']) {
    test(`Keyword search includes ${field} and ignores capitalization`, async () => {
        const { filter, res } = await searchJobs({ search: 'Python' });
        const condition = filter.$or.find((item) => field in item);
        assert.ok(condition);
        assert.ok(condition[field].test('Experience with PYTHON'));
        assert.equal(condition[field].test('Java'), false);
        assert.equal(res.statusCode, 200);
    });
}

for (const type of ['full-time', 'part-time', 'internship', 'contract']) {
    test(`Job search filters by ${type}`, async () => {
        const { filter, res } = await searchJobs({ type });
        assert.deepEqual(filter, { status: 'open', type });
        assert.equal(res.statusCode, 200);
    });
}

test('Keyword and category filters can be combined', async () => {
    const { filter } = await searchJobs({ search: '  Montreal  ', type: 'internship', remote: 'true' });
    assert.equal(filter.status, 'open');
    assert.equal(filter.type, 'internship');
    assert.equal(filter.remote, true);
    assert.ok(filter.$or[0].title.test('Montreal'));
});

test('Empty or whitespace filters return all open jobs', async () => {
    const { filter } = await searchJobs({ search: '   ', type: '' });
    assert.deepEqual(filter, { status: 'open' });
});

test('Search treats regex characters as literal text', async () => {
    const { filter } = await searchJobs({ search: 'C++ (dev)' });
    const rx = filter.$or[0].title;
    assert.ok(rx.test('C++ (dev)'));
    assert.equal(rx.test('CCC dev'), false);
});

test('No matching jobs returns an empty list', async () => {
    const { res } = await searchJobs({ search: 'nonexistent' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.jobs, []);
});

test('Invalid category is rejected before querying the database', async () => {
    const { filter, res } = await searchJobs({ type: 'invalid' });
    assert.equal(filter, undefined);
    assert.equal(res.statusCode, 400);
});

test('Non-string search is rejected before querying the database', async () => {
    const { filter, res } = await searchJobs({ search: ['Python', 'Java'] });
    assert.equal(filter, undefined);
    assert.equal(res.statusCode, 400);
});

test('Job search handles database errors', async () => {
    JobPosting.find = () => { throw new Error('Database unavailable'); };
    const res = mockRes();
    await listOpenJobs({ query: {} }, res);
    assert.equal(res.statusCode, 500);
});

test('Job details return all posting information', async () => {
    const job = { _id: id, title: 'Developer', description: 'Build software', requirements: ['JS'], salaryMin: 50000, salaryMax: 70000, positions: 2, deadline: '2026-12-20', type: 'full-time', resumeRequired: false };
    JobPosting.findOne = async (filter) => {
        assert.deepEqual(filter, { _id: id, status: 'open' });
        return job;
    };
    const res = mockRes();
    await getJob({ params: { id } }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.job, job);
});

test('Job details reject missing or closed postings', async () => {
    JobPosting.findOne = async (filter) => {
        assert.equal(filter.status, 'open');
        return null;
    };
    const res = mockRes();
    await getJob({ params: { id } }, res);
    assert.equal(res.statusCode, 404);
});

test('Job details reject malformed IDs without a database lookup', async () => {
    JobPosting.findOne = () => { throw new Error('Unexpected lookup'); };
    const res = mockRes();
    await getJob({ params: { id: 'bad-id' } }, res);
    assert.equal(res.statusCode, 404);
});

test('Job details handle database errors', async () => {
    JobPosting.findOne = async () => { throw new Error('Database unavailable'); };
    const res = mockRes();
    await getJob({ params: { id } }, res);
    assert.equal(res.statusCode, 500);
});
