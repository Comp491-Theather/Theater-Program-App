# Backend Plan — Theater Program App

Planning documents for the backend half of the COMP 490/491 project. No code yet —
these exist so the backend members agree on the stack, schema, and API contract
*before* anyone writes an endpoint, and so the frontend team can start against a
known contract.

| Doc | What it covers |
| --- | --- |
| [01-architecture.md](01-architecture.md) | Stack choice, repo layout, how the AI pieces fit |
| [02-data-model.md](02-data-model.md) | Tables, columns, enums, indexes |
| [03-api-spec.md](03-api-spec.md) | Every endpoint, request/response shapes, errors |
| [04-delivery-plan.md](04-delivery-plan.md) | Increment 1 / 2 breakdown and task split |
| [05-open-questions.md](05-open-questions.md) | Decisions the team still owes |

## Source material

Derived from two team documents:

- **Comp 490 Project** — project idea, components, six user stories, dataset links.
- **Use Case Diagrams** — full use case write-ups (actors, preconditions, scenarios,
  exceptions, priority, increment) for all six stories.

## The six use cases at a glance

| # | Use case | Priority | Increment |
| --- | --- | --- | --- |
| 1 | ViewNearbyEvents | Essential | First |
| 2 | PostEvent | Essential | First |
| 3 | SearchEvent | Essential | First |
| 4 | FilterEvents | Essential | First |
| 5 | RecommendAuditions | High | Second |
| 6 | BuildResumeWithAIChatbot | High | Second |

## Status

- Language: **Python** — decided.
- Framework: **FastAPI** — proposed in [01-architecture.md](01-architecture.md), needs team sign-off.
- Database: **undecided** — see [the DB section](01-architecture.md#database-undecided)
  and [open question 1](05-open-questions.md#1-which-database).
