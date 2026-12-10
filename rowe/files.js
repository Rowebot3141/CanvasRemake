/* =====================================================================
   rowe/files.js  ·  OWNER: Rowe

   Everything about files on the student side:
   - Keeps the real files a student uploads (IndexedDB, this browser only)
     so their submission can be previewed afterwards
   - Download one file, or "Download all" as a .zip
   - Previews PDFs, images, text and Markdown (inline or in a pop-up)
   - Makes sample teacher attachments for the demo (the dummy data only
     has file names), so their download and preview buttons work

     App.files.save(file)           -> Promise<id>
     App.files.get(id)              -> Promise<{ blob, name, type } | null>
     App.files.download(blob, name)
     App.files.zip([{ name, blob }])-> Promise<Blob>
     App.files.attachment(name, a)  -> Promise<Blob>   (demo files)
     App.files.kind(name, type)     -> 'pdf' | 'image' | 'markdown' | 'text' | null
     App.files.previewInto(el, file)            file = { blob, name, type }
     App.files.openPreview({ name, load() })    pop-up with a Download button
   ===================================================================== */
(function () {
  'use strict';
  const U = App.utils;
  const { esc, icon } = U;

  /* ---------- Saved files (IndexedDB, falls back to memory) ---------- */
  const memory = new Map();
  let dbPromise = null;
  function db() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve) => {
        try {
          const req = indexedDB.open('capstone-files', 1);
          req.onupgradeneeded = () => req.result.createObjectStore('files', { keyPath: 'id' });
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        } catch (e) {
          resolve(null);
        }
      });
    }
    return dbPromise;
  }
  function tx(mode, fn) {
    return db().then(
      (d) =>
        new Promise((resolve) => {
          if (!d) return resolve(undefined);
          try {
            const t = d.transaction('files', mode);
            const req = fn(t.objectStore('files'));
            t.oncomplete = () => resolve(req && req.result);
            t.onerror = () => resolve(undefined);
          } catch (e) {
            resolve(undefined);
          }
        })
    );
  }

  function save(file) {
    const id = U.uid('file');
    const rec = { id, blob: file, name: file.name, type: file.type || '' };
    memory.set(id, rec);
    return tx('readwrite', (s) => s.put(rec)).then(() => id);
  }
  function get(id) {
    if (!id) return Promise.resolve(null);
    if (memory.has(id)) return Promise.resolve(memory.get(id));
    return tx('readonly', (s) => s.get(id)).then((rec) => rec || null);
  }

  /* ---------- Download ---------- */
  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  /* ---------- .zip (stored, no compression: fine for PDFs and photos) ---------- */
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function readBytes(blob) {
    if (blob.arrayBuffer) return blob.arrayBuffer().then((b) => new Uint8Array(b));
    return new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(new Uint8Array(r.result));
      r.readAsArrayBuffer(blob);
    });
  }
  async function zip(files) {
    const enc = new TextEncoder();
    const now = new Date();
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const used = {};
    const parts = [];
    const central = [];
    let offset = 0;
    let centralSize = 0;
    for (const f of files) {
      // the same name twice becomes "name (2).pdf"
      let fname = f.name;
      if (used[fname]) {
        const dot = fname.lastIndexOf('.');
        fname = dot > 0 ? fname.slice(0, dot) + ' (' + (used[f.name] + 1) + ')' + fname.slice(dot) : fname + ' (' + (used[f.name] + 1) + ')';
      }
      used[f.name] = (used[f.name] || 0) + 1;
      const data = await readBytes(f.blob);
      const name = enc.encode(fname);
      const crc = crc32(data);

      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x0800, true); // names are UTF-8
      local.setUint16(8, 0, true);
      local.setUint16(10, time, true);
      local.setUint16(12, date, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true);
      local.setUint32(22, data.length, true);
      local.setUint16(26, name.length, true);
      local.setUint16(28, 0, true);
      parts.push(local.buffer, name, data);

      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true);
      cen.setUint16(4, 20, true);
      cen.setUint16(6, 20, true);
      cen.setUint16(8, 0x0800, true);
      cen.setUint16(10, 0, true);
      cen.setUint16(12, time, true);
      cen.setUint16(14, date, true);
      cen.setUint32(16, crc, true);
      cen.setUint32(20, data.length, true);
      cen.setUint32(24, data.length, true);
      cen.setUint16(28, name.length, true);
      cen.setUint32(42, offset, true);
      central.push(cen.buffer, name);

      offset += 30 + name.length + data.length;
      centralSize += 46 + name.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [end.buffer]), { type: 'application/zip' });
  }

  /* ---------- Demo teacher attachments ----------
     The dummy data only lists names like 'Practice-Set-4.2.pdf', so we
     draw a simple stand-in file the first time it is asked for. */
  const ascii = (t) =>
    String(t)
      .replace(/[‘’]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/[–—]/g, '-')
      .replace(/♭/g, 'b')
      .replace(/[^\x20-\x7e]/g, '');

  function makePdf(title, lines) {
    const pdfText = (t) => ascii(t).replace(/[\\()]/g, (m) => '\\' + m);
    let y = 720;
    let content = 'BT /F2 22 Tf 64 ' + y + ' Td (' + pdfText(title) + ') Tj ET\n';
    y -= 34;
    lines.forEach((line) => {
      content += 'BT /F1 12 Tf 64 ' + y + ' Td (' + pdfText(line) + ') Tj ET\n';
      y -= line ? 24 : 12;
    });
    const objs = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
      '<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream',
    ];
    let out = '%PDF-1.4\n';
    const offsets = [];
    objs.forEach((o, i) => {
      offsets.push(out.length);
      out += i + 1 + ' 0 obj\n' + o + '\nendobj\n';
    });
    const xref = out.length;
    out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    return new Blob([out], { type: 'application/pdf' });
  }

  function makeImage(label) {
    return new Promise((resolve) => {
      const c = document.createElement('canvas');
      c.width = 1200;
      c.height = 800;
      const g = c.getContext('2d');
      const sky = g.createLinearGradient(0, 0, 0, 800);
      sky.addColorStop(0, '#f6c28b');
      sky.addColorStop(0.55, '#e98a6b');
      sky.addColorStop(1, '#3b3f6b');
      g.fillStyle = sky;
      g.fillRect(0, 0, 1200, 800);
      g.fillStyle = '#ffe6a8';
      g.beginPath();
      g.arc(820, 430, 90, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#2a2d4f';
      g.beginPath();
      g.moveTo(0, 620);
      g.lineTo(260, 430);
      g.lineTo(470, 600);
      g.lineTo(700, 400);
      g.lineTo(1200, 640);
      g.lineTo(1200, 800);
      g.lineTo(0, 800);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.font = '600 30px system-ui, sans-serif';
      g.fillText(ascii(label), 40, 60);
      c.toBlob((b) => resolve(b), 'image/jpeg', 0.88);
    });
  }

  const attachmentCache = {};
  function attachment(name, a) {
    const key = (a ? a.id : '') + '/' + name;
    if (!attachmentCache[key]) {
      const course = a ? App.db.course(a.course) : null;
      const ext = (name.split('.').pop() || '').toLowerCase();
      if (/^(jpe?g|png)$/.test(ext)) attachmentCache[key] = makeImage(name);
      else if (ext === 'pdf') {
        const title = name.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ');
        const lines = [
          course ? course.name + ' - ' + course.teacher : '',
          a ? 'For: ' + a.title : '',
          '',
          'Name: ______________________________    Period: ____',
          '',
        ];
        for (let i = 1; i <= 8; i++) lines.push(i + '.  ________________________________________________');
        lines.push('', 'Sample file made for the Capstone demo.');
        attachmentCache[key] = Promise.resolve(makePdf(title, lines));
      } else attachmentCache[key] = Promise.resolve(new Blob(['Sample file for the Capstone demo: ' + name + '\n'], { type: 'text/plain' }));
    }
    return attachmentCache[key];
  }

  /* ---------- Previews ---------- */
  const TEXT_EXT = ['txt', 'csv', 'json', 'js', 'py', 'java', 'html', 'css', 'log'];
  function kind(name, type) {
    const ext = (String(name).split('.').pop() || '').toLowerCase();
    type = type || '';
    if (ext === 'pdf' || type === 'application/pdf') return 'pdf';
    if (/^image\/(png|jpe?g|gif|webp|svg\+xml|bmp)$/.test(type) || /^(png|jpe?g|gif|webp|svg|bmp)$/.test(ext)) return 'image';
    if (ext === 'md' || ext === 'markdown' || type === 'text/markdown') return 'markdown';
    if (TEXT_EXT.includes(ext) || type.startsWith('text/')) return 'text';
    return null;
  }

  /* A small Markdown reader: headings, lists, bold, italic, code, links, quotes */
  function markdown(src) {
    const inline = (t) =>
      esc(t)
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
        .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    const out = [];
    let list = null;
    let para = [];
    let code = null;
    const flushPara = () => {
      if (para.length) out.push('<p>' + inline(para.join(' ')) + '</p>');
      para = [];
    };
    const flushList = () => {
      if (list) out.push('<' + list.tag + '>' + list.items.map((i) => '<li>' + inline(i) + '</li>').join('') + '</' + list.tag + '>');
      list = null;
    };
    String(src).replace(/\r/g, '').split('\n').forEach((line) => {
      if (code) {
        if (/^```/.test(line)) {
          out.push('<pre><code>' + esc(code.join('\n')) + '</code></pre>');
          code = null;
        } else code.push(line);
        return;
      }
      let m;
      if (/^```/.test(line)) {
        flushPara();
        flushList();
        code = [];
      } else if ((m = line.match(/^(#{1,4})\s+(.*)/))) {
        flushPara();
        flushList();
        out.push('<h' + (m[1].length + 1) + '>' + inline(m[2]) + '</h' + (m[1].length + 1) + '>');
      } else if ((m = line.match(/^\s*([-*+]|\d+\.)\s+(.*)/))) {
        flushPara();
        const tag = /\d/.test(m[1]) ? 'ol' : 'ul';
        if (!list || list.tag !== tag) {
          flushList();
          list = { tag, items: [] };
        }
        list.items.push(m[2]);
      } else if ((m = line.match(/^>\s?(.*)/))) {
        flushPara();
        flushList();
        out.push('<blockquote>' + inline(m[1]) + '</blockquote>');
      } else if (!line.trim()) {
        flushPara();
        flushList();
      } else {
        flushList();
        para.push(line.trim());
      }
    });
    if (code) out.push('<pre><code>' + esc(code.join('\n')) + '</code></pre>');
    flushPara();
    flushList();
    return out.join('');
  }

  /* Draw a preview of { blob, name, type } into el */
  function previewInto(el, file) {
    if (el._previewUrl) URL.revokeObjectURL(el._previewUrl);
    el._previewUrl = null;
    if (!file || !file.blob) {
      el.innerHTML = '<div class="preview-empty">' + icon('file', 26) + '<p>This file wasn’t saved in this browser, so it can’t be previewed here.</p></div>';
      return;
    }
    const k = kind(file.name, file.type);
    if (k === 'pdf' || k === 'image') {
      const url = URL.createObjectURL(file.blob);
      el._previewUrl = url;
      el.innerHTML =
        k === 'pdf'
          ? '<iframe class="preview-pdf" src="' + url + '#toolbar=0&navpanes=0" title="Preview of ' + esc(file.name) + '"></iframe>'
          : '<img class="preview-img" src="' + url + '" alt="Preview of ' + esc(file.name) + '">';
      return;
    }
    if (k === 'text' || k === 'markdown') {
      el.innerHTML = '<p class="muted small">Loading preview…</p>';
      file.blob.text().then((t) => {
        const short = t.length > 60000 ? t.slice(0, 60000) + '\n…' : t;
        el.innerHTML = k === 'markdown' ? '<div class="preview-md prose">' + markdown(short) + '</div>' : '<pre class="preview-text">' + esc(short) + '</pre>';
      });
      return;
    }
    const ext = (file.name.split('.').pop() || 'this').toLowerCase();
    el.innerHTML = '<div class="preview-empty">' + icon('file', 26) + '<p>Previews for .' + esc(ext) + ' files aren’t available yet. Download it to open it.</p></div>';
  }

  /* Pop-up preview with Download and Close. opts = { name, load: () => Promise<{blob,name,type}> } */
  function openPreview(opts) {
    const root = document.getElementById('overlay-root');
    const wrap = document.createElement('div');
    wrap.className = 'preview-overlay';
    wrap.innerHTML =
      '<div class="preview-dialog card" role="dialog" aria-modal="true" aria-label="Preview of ' + esc(opts.name) + '">' +
      '<div class="preview-head">' + icon('file', 18) + '<strong class="truncate">' + esc(opts.name) + '</strong>' +
      '<button class="btn btn-small" data-dl>' + icon('download', 16) + 'Download</button>' +
      '<button class="btn-icon btn-small" data-close aria-label="Close preview">' + icon('x', 18) + '</button></div>' +
      '<div class="preview-body" data-body><p class="muted small">Loading preview…</p></div></div>';
    root.appendChild(wrap);
    const body = wrap.querySelector('[data-body]');
    let file = null;
    opts.load().then((f) => {
      file = f;
      previewInto(body, f);
    });
    let off = () => {};
    const close = () => {
      off();
      if (body._previewUrl) URL.revokeObjectURL(body._previewUrl);
      document.removeEventListener('keydown', onKey);
      wrap.remove();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) close();
    });
    wrap.querySelector('[data-close]').addEventListener('click', close);
    wrap.querySelector('[data-dl]').addEventListener('click', () => {
      if (file && file.blob) download(file.blob, file.name);
    });
    wrap.querySelector('[data-close]').focus();
    off = App.on('route', close);
  }

  App.files = { save, get, download, zip, attachment, kind, markdown, previewInto, openPreview };
})();
