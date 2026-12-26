// Shows Google's own sign-in button. Google sends back a signed note saying who it is, and only the family's private records can say whether they're allowed in.
self.GoogleIn = (() => {
  const loads = () => loads.p ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = () => { loads.p = null; s.remove(); no(new Error()); }; document.head.append(s); });
  return {
    async show(box, client, got) {
      try {
        await loads(); if (!box.isConnected) return;
        google.accounts.id.initialize({ client_id: client, callback: r => got(r.credential), auto_select: false, ux_mode: 'popup' });
        google.accounts.id.renderButton(box, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', width: 260 });
      } catch { if (box.isConnected) box.textContent = navigator.onLine ? 'Google\u2019s button didn\u2019t load. Check your connection and open the app again, or use your code.' : 'You\u2019re offline. Connect to sign in.'; }
    },
    forget() { try { google.accounts.id.disableAutoSelect(); } catch { /* the button was never shown */ } }
  };
})();
