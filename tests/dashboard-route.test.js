import test from 'node:test';
import assert from 'node:assert/strict';
import {dashboardRoutes, isDashboardRoute, journeyReviewRoute} from '../src/dashboard-route.js';

test('review-only scenario route is unavailable outside development builds', () => {
 assert.equal(journeyReviewRoute, null);
 assert.equal(isDashboardRoute('#review-journeys'), false);
 for (const route of Object.values(dashboardRoutes)) {
  assert.equal(isDashboardRoute(route), true);
 }
});
