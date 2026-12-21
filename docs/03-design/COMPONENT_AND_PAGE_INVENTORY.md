# Component and Page Inventory

## MVP page / route

- `/` - primary workspace.
- No mandatory login, account area, or dashboard for MVP.
- Optional `/studio` can be a panel inside the workspace first; dedicated route only if implementation justifies it.

## Components

| Component | Responsibility |
|---|---|
| `RequestInput` | Paste raw request, validate empty / length, show local flags. |
| `AnalysisToolbar` | Analyse, cancel, retry, reset, provider status. |
| `SourceViewer` | Render original text and link verified quote spans. |
| `BriefSummary` | Project type and ambiguity summary. |
| `RequirementCard` | Edit a confirmed / unclear / missing item with status. |
| `ValidationNotice` | Explain quote rejection / downgrade. |
| `DefinitionOfDoneList` | Editable checklist with source item traceability. |
| `ClientQuestionsList` | Prioritized questions with copy action. |
| `AuditTrail` | User edit history. |
| `ExportMenu` | Copy Markdown, download Markdown, print. |
| `ProviderStatus` | Local / hosted provider status without exposing credentials. |
| `StudioWorkspace` | Phase 3 only: template selection and preview. |

## Reusable component rules

- Components display data; domain rules live in tested utility modules.
- All forms have labels and accessible validation messages.
- AI content is never trusted because it came from a typed component.
- Every status has text, not only colour.
- Every destructive action (clear / remove all) requires confirmation or undo.
