// Flickhoney settings.
// You can paste your keys here, OR leave them empty and enter them in the
// site's Settings window (they are then saved in your browser only).
//
// TMDB key (free): https://www.themoviedb.org/settings/api
//   Either the short "API Key" or the long "API Read Access Token" works.
// OMDb key (free, optional): https://www.omdbapi.com/apikey.aspx
//   Adds IMDb, Rotten Tomatoes and Metacritic scores.
//
// NOTE: when the site is public on the internet, anyone can read keys put
// in this file. That is normal for TMDB/OMDb free keys, but you can move
// the calls to a small server later if you want to hide them.

window.FLICKHONEY_CONFIG = {
  TMDB_KEY: "b1cb0268943576c44f7f7c1c0d82c066",
  OMDB_KEY: "c755acd3",
  COUNTRY: "GR",      // where-to-watch country (two-letter code)
  LANGUAGE: "en-US",  // movie text language, e.g. "el-GR" for Greek

  // ---- Ads (Google AdSense) ----
  // Leave CLIENT empty until your AdSense account is approved. Until then the
  // ad spaces show a small "Go Pro" banner instead. Pro members never see ads.
  ADS: {
    CLIENT: "ca-pub-9998734808633197",            // e.g. "ca-pub-1234567890123456"
    SLOTS: {               // ad unit IDs from AdSense > Ads > By ad unit
      home: "2935668299",            // wide banner under Discover
      grid: "7310027575",            // in-feed ad between movie posters
      movie: "7992553851",           // on each movie page
      footer: "1040132693"           // above the footer
    }
  },

  // ---- Flickhoney Pro (Polar, polar.sh/dashboard/nickar82) ----
  PRO: {
    PRICE_MONTHLY: "$1.99",
    PRICE_YEARLY: "$19.90",          // 10 x 1.99 = 2 months free
    PRICE_LIFETIME: "$39.99",        // one payment, Pro forever (set "" to hide this plan)
    MONTHLY_URL: "https://buy.polar.sh/polar_cl_Rx86EqJT0iJR5xEKZHi1wav2cU3AP9ovXw76P2biV3u",   // Polar checkout link, monthly plan
    YEARLY_URL: "https://buy.polar.sh/polar_cl_xPa1Ywqmtej07lZqYD75NJ590O0mBau61uwVq0XDnkG",    // Polar checkout link, yearly plan
    LIFETIME_URL: "https://buy.polar.sh/polar_cl_gKmVn5G26IWFZ8A2MgCpofP1ZNtjIkB1eFnbs3S7KDB",  // Polar checkout link, lifetime (one payment)
    // Where license keys are checked. Leave as is; if browsers block it,
    // deploy worker/license-proxy.js on Cloudflare and put its URL here.
    POLAR_ORG: "9bf6cf5f-1a7b-48a4-8483-a93c405ffc34",   // Polar organization ID
    POLAR_BENEFIT: "a9caafd0-4211-4651-bfe4-6718f15f2e03"   // this site's "Flickhoney Pro key" benefit
  }
};

// ---- Sign in + sync across devices (Firebase, free plan is enough) ----
// Flickhoney has its OWN Firebase project, so its accounts are separate from the other sites.
// Leave apiKey empty and the Sign in button stays hidden. Setup steps: README → "Sign in".
window.HONEY_SITE = {
  OWNERS: ["3b2be53a9e6e30ea2503122f492b3c54ef5cd0a1285cd491bd7096efbeb0d52f"],   // site owner: Pro on every device once signed in (SHA-256 of "google.com:<Google account ID>")
  GA_ID: "G-52B0TWE4MY",                             // Google Analytics 4 measurement ID (G-XXXXXXXXXX); empty = off. Only loads after the visitor accepts.
  ID: "flickhoney",
  NAME: "Flickhoney",
  DB_KEY: "flickhoney.db.v1",            // what gets synced: lists, diary, ratings, settings
  LIC_KEY: "flickhoney.pro.v1",          // and Pro
  AUTH: {
    FIREBASE: {                      // Firebase console → Project settings → Your apps → Web app → config
      apiKey: "AIzaSyDznbXtc5vajXaf2SsaCofoBpjEHO8DRvc",
      authDomain: "flickhoney-af342.firebaseapp.com",
      projectId: "flickhoney-af342",
      appId: "1:274114695410:web:5270af4647df057ca7c06b"
    },
    PROVIDERS: ["google"]           // add "facebook", "microsoft", "apple", "github", "twitter" once switched on in Firebase
  },
  // Weekly newsletter (Brevo) for signed-in people who tick the box in their account window.
  // FORM_URL: Brevo → Contacts → Forms → this site's form → Share → the form's action URL (…sibforms.com/serve/…)
  // LIST_ID: the number of this site's Brevo list. Sending runs from .github/workflows/newsletter.yml (needs the BREVO_KEY secret).
  NEWS: {
    FORM_URL: "https://36685711.sibforms.com/serve/MUIFAKiG50EJkFjB0S7mi-dFKa3WPAIyDhnZjUkjT8STporP0b0TFngVCDbAmw2BGRWv_vtJA0MlDgnaxs81AAl2tCAm_h8orpaO-NORRXi4c10gvnOUeSoU0JD5QPiPZ6UyyUELE7apWNRaXpkLs5l9hXJXrIEUx0UyQHFoIUdk3mnpKCWCv0SjDYAkKYtxv7Q11C-MBtxWL-l9Jw",
    LIST_ID: 3,
    SENDER_EMAIL: "news@flickhoney.com",
    SENDER_NAME: "Flickhoney",
    LABEL: "Email me the weekly Flickhoney newsletter"
  }
};
