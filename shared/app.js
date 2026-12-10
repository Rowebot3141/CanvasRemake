/* =====================================================================
   shared/app.js  ·  OWNER: shared (tell the group before changing)

   Loaded last. Runs every App.onStart() hook, then draws the first page.
   ===================================================================== */
(function () {
  'use strict';

  function boot() {
    App._runStart();
    App.router.start();
    App.emit('ready');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
