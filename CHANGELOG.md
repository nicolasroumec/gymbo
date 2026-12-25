# Changelog

All notable changes to Gymbo are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.4.0] - 2026-12-25

New interface. It also covers what was tagged as `v0.2.0` and `v0.3.0`, which had no entry here.

**Upgrading an existing copy:** run `npx supabase db push --remote`. There is a new migration that adds a color to each routine.

### Added

- **Home** with the week at a glance, the next routine with its targets, and quick logging of activities, body weight and steps.
- **Routine colors**, used across the week, the calendar and the workout.
- **Full-screen workout** with one exercise open at a time, a progress bar and a summary before saving. The rest timer keeps running when you leave the screen or reload.
- **Month calendar** in History, with the detail of each day.
- **Conclusions** in Progress ("You are up 5 kg since March"), shown only when there is enough data.
- **Undo** after deleting or discarding.

### Changed

- New visual design, app icon and navigation: Home, History, Progress and Plan. Settings opens from Home.
- A routine is now edited on a single screen: name, color and exercises.
- Set types show their full name and an explanation instead of initials.
- A routine with saved workouts can be archived but not deleted.
- Better contrast, keyboard focus and screen reader support.

### Fixed

- Removing an exercise from a workout and adding it back no longer duplicates its history.
- Sign in tells an unconfirmed email apart from a wrong password.

## [0.1.0] - 2026-12-23

First version.

### Added

- **Workout logging** designed for the phone: one row per set, what you did last time next to each one, set types, supersets, notes per set, a rest timer and a short notation (`8-6-4 x 20`). The workout in progress is kept as a local draft until it is saved.
- **Exercise catalog** with editable muscle groups, equipment, weight step and video link.
- **Routines** in a cycle: the app opens on today's workout, already built from its recipe.
- **Daily targets** for weight and reps using double progression, accepted with one tap.
- **Personal records** for weight, estimated 1RM and reps, flagged as soon as a set is marked as done.
- **Activities** with custom fields (minutes, distance, rounds), jump rope times, body weight and daily steps.
- **Stats**: progress and records per exercise, weekly sets and volume by muscle group, sessions per month, and jump rope, body weight and steps charts.
- **Data export**: a full JSON backup, or any table as CSV.
- **Installable app** (PWA) that opens without a connection.
- Spanish and English, light and dark theme.
- The app version is shown in the More page.
