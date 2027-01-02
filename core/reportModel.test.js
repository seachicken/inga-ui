import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyTestFiles, createReportModel, filterResults } from './reportModel.js';

const position = (path, name) => ({ path, name, line: 1, offset: 1 });
const changed = position('src/main/Changed.java', 'changed');
const production = { type: 'entrypoint', service: 'app', entrypoint: position('src/main/App.java', 'run'), origin: changed };
const testEntry = { type: 'entrypoint', service: 'app', entrypoint: position('src/main/AppTest.java', 'test'), origin: changed };
const nestedProduction = { ...production, entrypoint: position('src/test/generated/App.java', 'run') };
const similarPrefix = { ...production, entrypoint: position('src/testing/App.java', 'run') };
const testFiles = [testEntry.entrypoint.path];
const results = [[production, testEntry, nestedProduction, similarPrefix]];

test('scope filters report graph and entrypoint count using individual test files in the same directory', () => {
  assert.equal(filterResults(results, 'all', testFiles), results);
  assert.deepEqual(filterResults(results, 'production', testFiles), [[production, nestedProduction, similarPrefix]]);
  assert.deepEqual(filterResults(results, 'test', testFiles), [[testEntry]]);
  const model = createReportModel({ results }, 'test', testFiles);
  assert.equal(model.entrypointTree.reduce((sum, item) => sum + (item.declarations?.length || 0), 0), 1);
  assert.deepEqual(model.graphs[0].innerConnections[0].origins, [changed]);
  assert.deepEqual(model.graphs[0].innerConnections[0].entrypoint, testEntry.entrypoint);
});

test('connections to removed entrypoints are pruned', () => {
  const caller = position('src/main/Client.java', 'call');
  const upstream = { ...production, service: 'client', origin: caller };
  const connection = { type: 'connection', entrypoint: caller, origin: testEntry.entrypoint };
  assert.deepEqual(filterResults([[upstream, testEntry, connection]], 'production', testFiles), [[upstream]]);
});

test('production excludes test files from origins as well as entrypoints', () => {
  const testOrigin = position('internal/controller/controller_test.go', 'fixture');
  const productionFromTest = { ...production, origin: testOrigin };
  const results = [[production, productionFromTest, testEntry]];
  const tests = [...testFiles, testOrigin.path];
  assert.deepEqual(filterResults(results, 'production', tests), [[production]]);
  assert.deepEqual(filterResults(results, 'test', tests), [[testEntry]]);
});


test('test labels and scope use the same classification including IDE-specific test files', () => {
  const goTest = 'internal/controller/controller_test.go';
  const ideTest = 'custom/IntegrationFixture.go';
  const productionFile = 'internal/controller/controller.go';
  const paths = [goTest, ideTest, productionFile];
  assert.deepEqual(classifyTestFiles(paths, [ideTest]), [goTest, ideTest]);
  const entries = paths.map((path) => ({ ...production, entrypoint: position(path, 'run') }));
  const tests = classifyTestFiles(paths, [ideTest]);
  assert.deepEqual(filterResults([entries], 'production', tests), [[entries[2]]]);
  assert.deepEqual(filterResults([entries], 'test', tests), [[entries[0], entries[1]]]);
});
