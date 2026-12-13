# Working on HangaPrint

- Start at [specs.md](specs.md). Before changing behavior, read the affected feature specs and update the intended requirements and acceptance criteria. For bug fixes, capture the failing scenario first.
- Keep code, specs, and regression coverage in the same PR. Give new high-impact acceptance criteria stable IDs such as `CHECKOUT-04` and reference them in test names or verification notes. Keep each rule in its owning spec and link to it from related documentation.
- Use the PR template to link each updated spec and record verification. For implementation-only changes, explain in the PR why the documented behavior still holds.
- Run `npm run check:specs`, `npm run lint`, `npm run typecheck`, and `npm test`. Run the sandbox end-to-end test after building for changes to the customer journey, payments, or operator fulfilment.
