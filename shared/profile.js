/* =====================================================================
   shared/profile.js  ·  OWNER: shared (tell the group before changing)

   The student's profile: their name and profile picture.
   - Settings > Profile lets them pick a picture and change their name
   - Clicking the name + picture in the sidebar opens that section
   Saved on this device in App.store 'profile' ({ name, picture }).
   An empty name means "use the demo student's name".

     App.profile.get()          -> { name, firstName, initials, picture }
     App.profile.avatarHTML()   -> picture <img>, or initials if none
   Fires App.emit('profile') when anything changes.
   ===================================================================== */
(function () {
  'use strict';
  const { esc } = App.utils;

  const PICTURE_SIZE = 160; // pixels; small so it fits in browser storage

  function get() {
    const saved = App.store.get('profile') || {};
    const name = (saved.name || '').trim() || App.data.student.name;
    const parts = name.split(/\s+/).filter(Boolean);
    return {
      name,
      firstName: parts[0] || name,
      initials: (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.slice(0, 2)).toUpperCase(),
      picture: saved.picture || null,
    };
  }

  function avatarHTML(extraClass) {
    const p = get();
    const cls = 'avatar' + (extraClass ? ' ' + extraClass : '');
    // picture is a data: URL we made ourselves from the student's own image
    if (p.picture) return '<span class="' + cls + ' has-picture"><img src="' + esc(p.picture) + '" alt="" /></span>';
    return '<span class="' + cls + '">' + esc(p.initials) + '</span>';
  }

  function save(change) {
    App.store.update('profile', (p) => Object.assign({ name: '', picture: null }, p, change));
    App.emit('profile');
  }

  /* Shrink and crop an uploaded image to a small square data URL */
  function toSquare(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const side = Math.min(img.width, img.height);
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = PICTURE_SIZE;
          canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, PICTURE_SIZE, PICTURE_SIZE);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  App.addSettingsSection({
    id: 'profile',
    title: 'Profile',
    order: 5,
    render(el) {
      const p = get();
      const saved = App.store.get('profile') || {};
      el.innerHTML =
        '<div class="profile-edit">' +
        '<div class="profile-picture">' + avatarHTML('avatar-large') +
        '<div class="profile-picture-actions">' +
        '<label class="btn btn-small">Choose picture<input type="file" accept="image/*" data-picture hidden /></label>' +
        (p.picture ? '<button class="btn btn-small" data-remove-picture>Remove</button>' : '') +
        '<p class="muted small">A square photo works best. It is saved on this device only.</p>' +
        '</div></div>' +
        '<form class="profile-name" data-name-form>' +
        '<label for="profile-name-input"><strong>Name</strong></label>' +
        '<p class="muted small">Shown in the sidebar and on your dashboard.</p>' +
        '<div class="row"><input id="profile-name-input" class="input" maxlength="60" autocomplete="name" value="' + esc(saved.name || p.name) + '" placeholder="' + esc(App.data.student.name) + '" />' +
        '<button class="btn btn-primary" type="submit">Save</button></div>' +
        '</form></div>';

      el.querySelector('[data-picture]').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        if (!/^image\//.test(file.type)) {
          App.toast('That file isn’t a picture. Try a JPG or PNG.', { type: 'warning' });
          return;
        }
        toSquare(file)
          .then((url) => {
            save({ picture: url });
            App.toast('Profile picture updated.', { type: 'success' });
            this.render(el);
          })
          .catch(() => App.toast('Couldn’t read that picture. Try another one.', { type: 'danger' }));
      });
      const remove = el.querySelector('[data-remove-picture]');
      if (remove)
        remove.addEventListener('click', () => {
          save({ picture: null });
          this.render(el);
        });
      el.querySelector('[data-name-form]').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = el.querySelector('#profile-name-input').value.trim();
        save({ name: name === App.data.student.name ? '' : name });
        App.toast(name ? 'Name saved.' : 'Name reset to ' + App.data.student.name + '.', { type: 'success' });
        this.render(el);
      });
    },
  });

  App.profile = { get, avatarHTML };
})();
