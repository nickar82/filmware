# Flickhoney

Movie wiki: posters, ratings (TMDB, IMDb, Rotten Tomatoes, Metacritic, Letterboxd), trailers,
cast & crew with bios, soundtrack with previews, screenshots, reviews, where to watch,
watchlists, likes, custom lists and stats. A Nickar Electronic Games '82 project.

All settings are in `js/config.js`.

## Ads (Google AdSense)
1. Apply at https://adsense.google.com with your domain (flickhoney.com).
2. When approved, put your `ca-pub-...` ID in `ADS.CLIENT` and create ad units for
   `home`, `grid`, `movie`, `footer`; paste their IDs into `ADS.SLOTS`.
3. Add an `ads.txt` file in this folder with the line AdSense gives you.
4. In AdSense > Privacy & messaging, turn on the EU consent message (required in Greece/EU).
Until `ADS.CLIENT` is set, the ad spaces show a "Go Pro" banner. Pro members see no ads.

## Pro ($1.99/month, $19.90/year, $39.99 lifetime) with Lemon Squeezy
1. Create a store at https://lemonsqueezy.com (they handle payments and EU VAT).
2. New product "Flickhoney Pro", type Subscription, two variants:
   Monthly $1.99 and Yearly $19.90.
3. Turn on **License keys** for the product (activation limit e.g. 5 = browsers per buyer).
4. Copy each variant's **checkout link** into `PRO.MONTHLY_URL` and `PRO.YEARLY_URL`.
   For lifetime: a second product "Flickhoney Pro Lifetime", type **Single payment**, $39.99,
   license keys on, no expiry. Put its checkout link in `PRO.LIFETIME_URL` and add its
   product ID to `PRO.PRODUCT_IDS` too.
5. Put your store ID in `PRO.STORE_ID` and the product ID in `PRO.PRODUCT_IDS`.
Buyers get a license key by email and paste it in the Pro window.
The site re-checks the key every 3 days, so cancelled subscriptions turn back to free.

If activating a key shows "Couldn't reach the license server", deploy
`worker/license-proxy.js` on Cloudflare (free) and set `PRO.LICENSE_API` to its URL.

## Credits
Data and images: TMDB (this product uses the TMDB API but is not endorsed or certified by TMDB),
streaming data: JustWatch, ratings: OMDb, soundtrack previews: Apple iTunes Search API.
Commercial use (ads, Pro) needs a TMDB commercial licence and a paid OMDb plan.
