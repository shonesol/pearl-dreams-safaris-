/* Brendava security + AI settings (all values here are PUBLIC; secrets live only in the Worker).
   Until apiBase AND turnstileSiteKey are filled in, the site keeps working exactly as before
   (legacy mode: no Turnstile, no AI widget). Fill both in to switch the protections on. */
window.BV_CONFIG = {
  apiBase: "",            // your Worker URL, e.g. "https://brendava-global-ai.YOURNAME.workers.dev"
  turnstileSiteKey: "",   // Cloudflare dashboard > Turnstile > your widget > Site key (public)
  firebase: {             // same public web config the site already uses
    apiKey: "AIzaSyAm3w6yrzOWzNpqNgKpGqjwaweqJaC0sXo",
    authDomain: "pearldreamssafaris-ab35b.firebaseapp.com",
    projectId: "pearldreamssafaris-ab35b",
    storageBucket: "pearldreamssafaris-ab35b.appspot.com",
    messagingSenderId: "732800395999",
    appId: "1:732800395999:web:e2925b1c7ee4bd818ad76a"
  }
};
