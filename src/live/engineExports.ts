/**
 * Entry point for the test bundle.
 *
 * `scripts/e2e-live.mjs` drives the real planner against real websites. It
 * imports this bundle rather than the TypeScript sources, so the test exercises
 * exactly the code that ships, and does not depend on a runtime that can strip
 * types and resolve extensionless imports.
 */
export { plan, locatorFor, routeGoal, scoreElement, phrase, describeScreen } from './planner';
export type { Goal, Objective, PageInventory, PageElement, PlannedStep } from './planner';
export { LIVE_GOALS, goalById } from './goals';
export { matchWords, normalise } from '../engine/normalise';
export { matchStrength, fuzzyEquals, editDistance, budgetFor } from '../engine/fuzzy';
