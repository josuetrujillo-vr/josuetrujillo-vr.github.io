# 3D Portfolio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Replace the flat scroll scene with real 3D models and add Electronic Cats, projects and contributions content.

**Architecture:** One fixed WebGL canvas behind semantic HTML. Each section owns a `[data-scene-slot]`; the stage places a model on that slot every frame. A single filament buffer morphs between models because every model exposes its edges as segments. Pure logic (timeline, sampling, contribution parsing) has no Three.js dependency and is unit tested.

**Tech Stack:** HTML, CSS, ES modules, vendored Three.js 0.188.0, node:test, Playwright, GitHub Actions.

**Spec:** docs/superpowers/specs/2026-12-27-3d-portfolio-design.md

## Global Constraints
- Static site served from `docs/`; no build step, no runtime CDN for scripts.
- Colors: ink `#08090b`, text `#f2eee7`, accent `#ff8759`.
- Electronic Cats copy: no screenshots, code, links, vendors or coworker names. Figures: 56 opened, 42 merged, 4 repositories.
- Private projects say «Código privado» and have no code link.
- Reduced motion, no WebGL or no JS: still images and full content.
- Commits in English, Conventional Commits.

## Review Focus
- Contribution data unreachable or malformed: bundled copy is used, page never breaks (Task 1).
- WebGL missing or context lost: still images return (Task 4).
- Opening a direct link such as `#contact`: correct stage, no wait (Task 4).
- Phone width 390 px: no horizontal overflow, models never cover text (Task 4).
- Dialog by keyboard: opens, Escape closes, focus returns (Task 4).

### Task 1: Pure logic
**Files:** create `docs/assets/scene/timeline.mjs`, `docs/assets/scene/filaments.mjs`, `docs/assets/contributions.mjs`; tests with the same names in `tests/`.
**Interfaces:** `locate(scrollY, stages, viewport) -> {from,to,mix}` with `stages:[{name,start,end}]`; `reveal(name, frame) -> 0..1`; `sampleSegments(segments, count, rng, maxLength) -> Float32Array(count*6)`; `samplePortrait(image, count, rng) -> Float32Array(count*6)`; `parseContributions(json) -> {total,days,updated}|null`; `summarize(data) -> {total,active,best,streak}`.
- [ ] Write failing tests: hold and transition values, clamping, determinism, sampled points lie on their segment, malformed JSON returns null.
- [ ] Implement, run `node --test tests/`, commit.

### Task 2: Models and stage
**Files:** create `docs/assets/scene/models.mjs`, `docs/assets/scene/stage.mjs`, `docs/assets/vendor/`; delete `scene-model.mjs`, `scene-renderer.mjs` and their tests.
**Interfaces:** `buildModel(name, data) -> {group, update({progress,time,active})}`; `createStage(canvas, options) -> {resize, render, still, dispose}|null`.
- [ ] Build the ten models, render each one, look at it, commit.

### Task 3: Content
**Files:** modify `docs/index.html`, `docs/assets/style.css`, `docs/assets/main.mjs`; create `docs/assets/images/projects/`, `docs/assets/images/models/`.
- [ ] Capture real screenshots of projects that run locally and inspect each one for private data.
- [ ] Write sections and dialogs, commit.

### Task 4: Verification
**Files:** rewrite `tests/browser-check.cjs`; update `README.md`.
- [ ] Automate the Review Focus list plus console errors; review desktop and phone captures; commit.

### Task 5: Data refresh and release
**Files:** create `.github/workflows/contributions.yml`, `tools/fetch-contributions.mjs`, `docs/assets/data/contributions.json`.
- [ ] Pull request, independent review, merge, check the live page, run the workflow, update the profile README.
