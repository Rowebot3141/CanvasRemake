/* =====================================================================
   rowe/planner-ai.js  ·  OWNER: Rowe

   The hook for REAL AI in the study planner (PRD PLN-5).
   Right now it is switched off, and the planner uses its built-in rules
   (rowe/planner.js). The rules always stay as the backup.

   HOW TO ADD REAL AI LATER (after checking with Mr. Webb which AI
   service you're allowed to use):

   1. NEVER put an API key in this file or anywhere in the website.
      Anyone can open the browser's developer tools and copy it.
   2. Make a tiny server function that holds the key (for example a
      Cloudflare Worker, Vercel function or Firebase function) and set a
      spending limit on the AI account.
   3. Set ENDPOINT below to that function's URL and `enabled` to true.
   4. The server function receives `context` (below), asks the AI for a
      plan, and returns JSON like:
        { "items": [ { "id": "calc-4", "minutes": 40, "reason": "Due tomorrow" } ],
          "summary": "Start with Calc, then English." }
   5. If anything fails, getPlan() returns null and the rules take over.
   ===================================================================== */
(function () {
  'use strict';

  const ENDPOINT = ''; // e.g. 'https://your-function.example.com/plan'

  App.plannerAI = {
    enabled: false,

    /* context = { minutes, now, tasks: [ { id, title, course, dueISO, points, minutes, steps } ] } */
    async getPlan(context) {
      if (!this.enabled || !ENDPOINT) return null;
      try {
        const res = await fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(context),
        });
        if (!res.ok) throw new Error('AI service answered ' + res.status);
        const data = await res.json();
        return Array.isArray(data.items) ? data : null;
      } catch (err) {
        console.warn('[planner-ai] falling back to the rules:', err);
        return null;
      }
    },
  };
})();
