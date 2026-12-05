FILMWARE - movie wiki
=====================

1) Get a free TMDB key (5 minutes)
   - Make an account at https://www.themoviedb.org/signup
   - Go to Settings > API > "Create" > Developer, fill the short form
   - Copy the "API Key" (short) or the "API Read Access Token" (long). Either works.

2) Optional: free OMDb key (adds IMDb, Rotten Tomatoes, Metacritic scores + US box office)
   - https://www.omdbapi.com/apikey.aspx  (choose FREE, 1,000 lookups a day)

3) Open index.html in Chrome. Paste the key(s) in the window that appears. Done.
   (Or put them in js/config.js so every visitor uses your keys.)

Tip: YouTube trailers sometimes refuse to play from a file opened by double-click.
They always play once the site is on a web host (or a local server).

Putting it online (nickar82.com)
   Upload the whole folder (index.html, css, js) to any static host:
   Netlify / Cloudflare Pages / GitHub Pages (free), then point a subdomain
   like films.nickar82.com to it in Porkbun DNS.
   Put your keys in js/config.js before uploading.

Your lists (To watch, Watched, Liked, Disliked)
   Saved in the browser you use. Use Export / Import in "My lists" to back them
   up or move them to another computer.

Credits: TMDB requires the line in the footer ("This product uses the TMDB API
but is not endorsed or certified by TMDB."). Keep it.
