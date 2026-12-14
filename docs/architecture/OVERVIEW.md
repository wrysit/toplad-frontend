# Architecture Overview

## Documented architecture
The repository README describes a standalone frontend built with HTML, CSS, and vanilla JavaScript, intended to integrate with a separate TopLad backend.

Expected logical layers from the README:
- `index.html`: application entry point
- `css/`: core, component, theme, and responsive styles
- `js/config.js`: API base URL, endpoints, feature flags
- `js/api.js`: backend integration layer
- `js/state.js`: lightweight client state
- `js/app.js`: application boot and routing
- `js/components/`: shared UI components
- `js/pages/`: page modules
- `js/mock/`: demo-only mock data

This is an initial map based on README documentation. Verify against the actual repository tree and source before relying on it for implementation.

## Integration boundary
Keep API calls behind the integration layer. Clearly distinguish demo/mock responses from live backend responses and show honest loading, empty, and error states.
