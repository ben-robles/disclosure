# Disclosure frontend

The React and TypeScript client uses Vite and TanStack Start. See the [local demo and real model setup](../README.md#try-the-local-demo) and [test commands](../CONTRIBUTING.md).

Routes live in `src/routes`. The browser queue, model adapter, grading and PDF generation live in `src/lib/disclosure`. The dev proxy sends `/api` to port 8000. The Cloud Run build sets `NITRO_PRESET=node-server`.

The initial UI was built with [Lovable](https://lovable.dev/projects/d5bf7d7a-0976-4812-a741-f173b29408ed).
