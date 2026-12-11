# Contributing

Thanks for helping improve the lamp builder.

## Getting started

1. Fork and clone the repository.
2. Run `npm start` and open http://localhost:8080.
3. Run `npm test` before opening a pull request (Node 20 or newer, no dependencies to install).

## Guidelines

- Keep it a static site: no bundler or framework. Browser code is plain ES modules.
- Keep `src/materials.js` free of DOM and three.js so it stays testable. Add a test when you change a formula or add a material.
- When you add a mesh or sheet material, cite where the numbers come from (supplier data sheet, standard) in the pull request.
- Saved projects must keep loading: if you change the project JSON format, bump its `v` field and convert older files on load.
- Use small, focused commits with clear messages, and update `CHANGELOG.md` for user-visible changes.

## Reporting bugs

Open an issue with your browser, steps to reproduce, and the project JSON (Export → Save project) if possible.

## Code of conduct

This project follows the [Contributor Covenant 2.1](https://www.contributor-covenant.org/version/2/1/code_of_conduct/). Be kind and constructive.
