// Cloud: optional sign-in so your best stars follow you across devices (Firebase).
//
// Nothing here is needed to play. Progress always saves on the device first (localStorage).
// If you sign in AND DK has approved your email, it is also copied to Firebase and merged
// with what's there, so every device ends up with the same record.
//
// The Firebase library is about 1 MB, so it only loads when you sign in (or were signed in
// before). That's done with `await import(...)`, which is like a lazy `import` in Python.
//
// Who may save is decided by Firestore security rules on Firebase's side (see firestore.rules),
// not by this file, so the public key below is safe to publish. Same Firebase project and rules
// as Card Table: each game keeps its own slot in the player's record (apps.napDrop here).

const Cloud = (() => {
  const CONFIG = {
    apiKey: 'AIzaSyDhPra7AiCWpW4nGARvjHNjT5EcgOFS3p4',
    authDomain: 'dk-games-a342c.firebaseapp.com',
    projectId: 'dk-games-a342c',
    storageBucket: 'dk-games-a342c.firebasestorage.app',
    messagingSenderId: '327132332597',
    appId: '1:327132332597:web:bcb145f08601fe16bfe77c',
  };
  const APP = 'napDrop';                      // this game's slot in the player's record
  const WAS_SIGNED_IN = 'napdrop:cloud';     // remembers to load Firebase on the next visit
  const EMAIL_FOR_LINK = 'napdrop:email-for-link';

  // state: 'off' (not signed in) | 'loading' | 'synced' | 'unapproved' | 'need-email' | 'error'
  let state = 'off', user = null, fb = null, listeners = [], getLocal = null, setLocal = null, merge = null;

  function emit() { listeners.forEach((f) => f(state, user)); }
  function setState(s) { state = s; emit(); }

  async function load() {
    if (fb) return fb;
    const [appMod, authMod, dbMod] = await Promise.all([
      import('./vendor/firebase/firebase-app.js'),
      import('./vendor/firebase/firebase-auth.js'),
      import('./vendor/firebase/firebase-firestore.js'),
    ]);
    const app = appMod.initializeApp(CONFIG);
    fb = { ...authMod, ...dbMod, auth: authMod.getAuth(app), db: dbMod.getFirestore(app) };
    fb.onAuthStateChanged(fb.auth, onUser);
    return fb;
  }

  async function onUser(u) {
    user = u;
    if (!u) { localStorage.removeItem(WAS_SIGNED_IN); setState('off'); return; }
    localStorage.setItem(WAS_SIGNED_IN, '1');
    setState('loading');
    try {
      const snap = await fb.getDoc(fb.doc(fb.db, 'players', u.uid));
      const cloud = snap.exists() ? ((snap.data().apps || {})[APP] || {}).stats : null;
      const merged = merge(getLocal(), cloud || {});
      setLocal(merged);
      await write(merged);
      setState('synced');
    } catch (e) {
      console.warn('Cloud sync:', e.code || e);
      setState(e.code === 'permission-denied' ? 'unapproved' : 'error');
    }
  }

  async function write(stats) {
    await fb.setDoc(fb.doc(fb.db, 'players', user.uid), {
      email: user.email,
      apps: { [APP]: { stats } },
      updated: fb.serverTimestamp(),
    }, { merge: true });
  }

  const api = {
    // get/set: read and replace the on-device record. mergeFn(local, cloud) combines two records.
    init(get, set, mergeFn) {
      getLocal = get; setLocal = set; merge = mergeFn;
      const linkLanding = /[?&]mode=signIn/.test(location.search) && /oobCode=/.test(location.search);
      if (localStorage.getItem(WAS_SIGNED_IN) || linkLanding) {
        load()
          .then(() => (linkLanding ? api.finishEmailLink() : null))
          .then((r) => { if (r === 'need-email') setState('need-email'); })
          .catch((e) => { console.warn('Cloud:', e.code || e); setState('error'); });
      }
    },
    onChange(f) { listeners.push(f); f(state, user); },
    get state() { return state; },

    async signInWithGoogle() {
      await load();
      await fb.signInWithPopup(fb.auth, new fb.GoogleAuthProvider());
    },

    async sendEmailLink(email) {
      await load();
      const url = location.origin + location.pathname;     // come back to this page
      await fb.sendSignInLinkToEmail(fb.auth, email, { url, handleCodeInApp: true });
      localStorage.setItem(EMAIL_FOR_LINK, email);
    },

    // Called when you arrive from the emailed link. Needs the email address again;
    // it's remembered if you asked for the link on this same device.
    async finishEmailLink(typedEmail) {
      await load();
      if (!fb.isSignInWithEmailLink(fb.auth, location.href)) return 'no-link';
      const email = typedEmail || localStorage.getItem(EMAIL_FOR_LINK);
      if (!email) return 'need-email';
      await fb.signInWithEmailLink(fb.auth, email, location.href);
      localStorage.removeItem(EMAIL_FOR_LINK);
      history.replaceState(null, '', location.pathname + location.hash);   // tidy the address bar
      return 'ok';
    },

    async signOut() { if (fb) await fb.signOut(fb.auth); },

    // Called after each new best. Quietly does nothing unless synced.
    push(stats) {
      if (state !== 'synced' || !user) return;
      write(stats).catch((e) => { console.warn('Cloud save:', e.code || e); setState(e.code === 'permission-denied' ? 'unapproved' : 'error'); });
    },
  };
  return api;
})();
