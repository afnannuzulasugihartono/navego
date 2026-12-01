comment on function public.opera_start_command(text, jsonb, integer, text, text) is
  'DEPRECATED 2026-10-08 (Wave E audit): no caller in functions, landing, extension, lib, scripts, or tests. Live paths call opera_enqueue directly. Retained because applied migrations are never rewritten; removal is an owner decision.';

comment on function public.opera_run(text, jsonb, integer, text, text) is
  'DEPRECATED 2026-10-08 (Wave E audit): the deferred-async redefinition from the two-phase API has no caller; live paths call opera_enqueue directly. Retained because applied migrations are never rewritten; removal is an owner decision.';

comment on function public.opera_run_workflow(text, jsonb, integer, text) is
  'DEPRECATED 2026-10-08 (Wave E audit): no caller in functions, landing, extension, lib, scripts, or tests. Live paths call opera_start_workflow plus opera_get_workflow_run directly. Retained because applied migrations are never rewritten; removal is an owner decision.';
