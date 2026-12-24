// Account: the optional sign-in box under the level picker, and how your best stars are
// packed up for the cloud (cloud.js does the Firebase part).
//
// Progress is a small record: { best: { 'Swing Time': 3, ... } }, keyed by level name so it
// still lines up if levels are added or moved. On this device each level's best is kept in
// localStorage ('napdrop.best<index>'), as before; the record is built from that and written
// back to it. Python analogy: a dict of level name -> stars, merged with max() per key.
(() => {
  'use strict';
  const LEVELS = window.NAP_LEVELS;
  const key = (i) => 'napdrop.best' + i;
  const read = (i) => { try { return JSON.parse(localStorage.getItem(key(i))) || 0; } catch { return 0; } };
  function getLocal() {
    const best = {};
    LEVELS.forEach((lv, i) => { const s = read(i); if (s) best[lv.name] = s; });
    return { best };
  }
  function setLocal(rec) {
    const best = (rec && rec.best) || {};
    LEVELS.forEach((lv, i) => { if (best[lv.name] > read(i)) localStorage.setItem(key(i), JSON.stringify(best[lv.name])); });
  }
  // two records -> one: the higher star count wins for each level
  function merge(a, b) {
    const best = { ...((a && a.best) || {}) };
    for (const [name, s] of Object.entries((b && b.best) || {})) best[name] = Math.max(best[name] || 0, s);
    return { best };
  }

  // ---- the sign-in box and dialog (plain HTML over the canvas) ----
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const modal = $('modal'), mbox = $('mbox');
  function openModal(html) { mbox.innerHTML = html; modal.hidden = false; }
  function closeModal() { modal.hidden = true; mbox.innerHTML = ''; }
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) closeModal(); });

  let cloudState = 'off', cloudUser = null;
  function renderAccount() {
    const el = $('account');
    const who = cloudUser && cloudUser.email ? `<b>${esc(cloudUser.email)}</b>` : 'you';
    const out = '<button class="link" data-act="out">Sign out</button>';
    el.innerHTML = {
      off: '<button class="link" data-act="in">Sign in</button> <small>to keep your stars on every device. Optional.</small>',
      loading: '<small>Signing in…</small>',
      synced: `<small>Stars synced as ${who}.</small> ${out}`,
      unapproved: `<small>Signed in as ${who}, waiting for approval. Stars stay on this device for now.</small> ${out}`,
      'need-email': '<small>Finishing sign-in…</small>',
      error: `<small>Couldn’t reach the stats server. Stars are saved on this device.</small> ${cloudUser ? out : ''}`,
    }[cloudState] || '';
    el.querySelectorAll('button').forEach((b) => { b.onclick = b.dataset.act === 'in' ? signInDialog : () => Cloud.signOut(); });
  }
  Cloud.onChange((state, user) => {
    cloudState = state; cloudUser = user;
    renderAccount();
    if (state === 'need-email') confirmEmailDialog();
  });

  function signInDialog() {
    openModal(`<h2>Sign in</h2><p>Your stars will follow you to any device where you sign in.</p>
      <button class="btn" id="g-in">Continue with Google</button>
      <p class="or">or get a sign-in link by email</p>
      <input type="email" id="em" placeholder="you@example.com" autocomplete="email">
      <button class="btn alt" id="em-go">Email me a link</button>
      <p class="msg" id="msg"></p>
      <button class="btn alt" id="close">Close</button>`);
    const msg = (t) => { $('msg').textContent = t; };
    $('close').onclick = closeModal;
    $('g-in').onclick = async () => {
      try { await Cloud.signInWithGoogle(); closeModal(); }
      catch (e) { msg(e.code === 'auth/popup-blocked' ? 'The sign-in window was blocked. Try the email link instead.' : 'Sign-in didn’t finish. Try again or use the email link.'); }
    };
    $('em-go').onclick = async () => {
      const email = $('em').value.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) return msg('Type your email address first.');
      try { await Cloud.sendEmailLink(email); msg(`Link sent to ${email}. Open it on this device to finish signing in.`); }
      catch (e) { msg('Couldn’t send the link. Check the address and try again.'); }
    };
  }
  // Opened the emailed link on a different device: Firebase needs the address typed again
  // (a safety check so a forwarded link can't sign someone else in).
  function confirmEmailDialog() {
    openModal(`<h2>Finish signing in</h2><p>Type the email address the link was sent to.</p>
      <input type="email" id="em2" autocomplete="email">
      <button class="btn" id="ok2">Sign in</button><button class="btn alt" id="no2">Cancel</button>`);
    $('no2').onclick = closeModal;
    $('ok2').onclick = async () => {
      const typed = $('em2').value.trim(); closeModal();
      try { await Cloud.finishEmailLink(typed); } catch (e) { cloudState = 'error'; renderAccount(); }
    };
  }

  // game.js calls this after a new best
  window.onNapProgress = () => Cloud.push(getLocal());
  renderAccount();
  Cloud.init(getLocal, setLocal, merge);
})();
