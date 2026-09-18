# 05 — Open Questions

Decisions the team owes. Each has a recommendation so the discussion starts from a
proposal rather than a blank page. Questions 3–8 are carried forward verbatim from the
"Open issues" sections of the use case document.

## 1. Which database?

**Blocks:** Phase 0, and therefore everything.

**Recommendation: PostgreSQL.** Adopt PostGIS if the deployment target offers it; if
not, use the bounding-box + haversine fallback, which is genuinely adequate at our scale.

| Option | For | Against |
| --- | --- | --- |
| Postgres + PostGIS | Real geo queries, real full-text search, one system | PostGIS not on every free tier |
| Postgres, plain | Available everywhere, still has full-text search | Distance math is ours to write (~30 lines) |
| MongoDB | Good geo indexes, flexible schema | Multi-field filtering (UC4) is weaker; no joins for role matching in UC5 |
| SQLite | Zero setup for local dev | No concurrent writes; not a deployment option |

Until this is settled, the repository interface in
[01-architecture.md](01-architecture.md#not-blocking-on-the-decision) keeps it from
blocking anyone. **This should not stay open past Phase 0** — the abstraction buys a week,
not a semester.

## 2. Where is the API deployed?

**Recommendation: Railway or Render.** Both give a managed Postgres and a free tier that
covers a semester. Decide before Phase 2 so the AI endpoints are tested against the real
deployment, not just localhost.

## 3. Does posting require moderator approval?

*From the use case doc, PostEvent open issue 1.*

**Recommendation: no for v1.** Events publish immediately; the `status` enum and the
staff endpoint exist in the schema so approval can be switched on with a config flag if a
demo needs it. A moderation queue nobody on the team is staffing just means posted events
never appear.

## 4. Can users edit or delete an event after posting?

*From the use case doc, PostEvent open issue 2.*

**Recommendation: yes to edit, soft-delete only.** `PATCH` for edits; `DELETE` sets
`status='cancelled'` and keeps the row. Hard-deleting an event with signups attached
destroys a theater's audition roster.

Follow-up for the team: should editing the date or location of an event with existing
signups notify those users? (Implies notifications, which are currently out of scope.)

## 5. What is the default search radius, and can users adjust it?

*From the use case doc, ViewNearbyEvents open issue 1.*

**Recommendation: 40 km default, user-adjustable**, stored as `profiles.default_radius_km`
and overridable per request via `radius_km`. 40 km covers a metro area without returning
another state. Community theater is regional — someone in New Haven will drive to
Hartford for a good role.

## 6. Should past events be hidden automatically?

*From the use case doc, ViewNearbyEvents open issue 2.*

**Recommendation: yes, by default, via query rather than a job.** `include_past=false` is
the default; no cron, no cleanup process, and past events stay reachable by direct link
so a shared link never 404s.

## 7. Should search support inline filters or only free text?

*From the use case doc, SearchEvent open issue 1.*

**Recommendation: both, because it is the same endpoint.** `GET /events` takes `q` and
the filter params together, so the frontend can ship free-text search first and add the
filter sheet later with no backend change.

Also from that use case: should recent/popular searches be suggested? **Recommendation:
defer.** `GET /events/suggest` covers typeahead; search history is a Phase 3 item at best.

## 8. Which filters are required for v1?

*From the use case doc, FilterEvents open issue 2.*

**Recommendation for v1:** date range, distance, `event_type`, `genre`, `format`,
`is_paid`. Defer `role_type` and `vocal_part` filters to Phase 2 — they require the join
to `event_roles` and are lower value until there are enough posts to filter.

Also from that use case: should filter selections persist between sessions?
**Recommendation: client-side.** Store the last filter set in Expo's local storage. No
backend work, and it is the right place for a per-device preference.

## 9. What signals feed the recommender?

*From the use case doc, RecommendAuditions open issue 1.*

Answered by [the weighting table](03-api-spec.md#recommendations--uc5-increment-2):
vocal part, skills, distance, age range, availability, recency — plus explicit feedback.
Open sub-question for the team: **do we use search history as a signal?** It improves
results and it is a privacy question worth answering deliberately rather than by default.

## 10. Export formats for resumes?

*From the use case doc, BuildResumeWithAIChatbot open issue 1.*

**Recommendation: PDF first, DOCX second.** Storing resume content as structured JSON
makes the second format a renderer, not a rewrite. PDF is what actually gets emailed to a
casting director; DOCX matters for people who want to keep editing.

## 11. How much does the chatbot auto-populate?

*From the use case doc, BuildResumeWithAIChatbot open issue 2.*

**Recommendation: auto-populate everything already in the profile** (name, height, vocal
part, skills, training, availability) and spend the conversation only on credits and on
tailoring to the target posting. The project's stated purpose is eliminating redundant
data entry — a chatbot that re-asks for a user's height contradicts it.

## 12. Which LLM provider, and who pays?

**Blocks:** Phase 2, Workstream F.

Needs an actual answer before UC6 starts: which provider, whose API key, what the
semester budget is, and whether the key can be shared across five developers. The client
goes behind an interface either way, so the code is not coupled to the answer — but the
key has to exist before anyone can test.

Ask the instructor whether the department provides API credits. Several do, and it is
worth ten minutes to find out before someone puts a personal card on it.

## 13. Are there theater/organization accounts?

Currently no — events belong to the user who posted them
([02-data-model.md](02-data-model.md#what-is-deliberately-absent)). If a real theater is
going to use this for a demo, they will likely want more than one person managing a post.
Worth asking whichever theater the team is talking to, before the schema hardens.
