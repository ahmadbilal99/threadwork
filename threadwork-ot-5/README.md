# Threadwork Occupational Therapy Centre

React + Vite site. Pages: Home, Services, Team, Testimonials, Contact, Booking.

## Run locally

    npm install
    npm run dev          # http://localhost:5173
    npm run build        # production build in dist/
    npm run preview      # preview the production build

## Project structure

    src/
      main.jsx            entry point, imports the CSS
      App.jsx             page map + layout (Nav, page, Footer)
      pages/              one file per page
      components/         Nav, Footer, Logo, ServiceCard, Testimonial, StitchDivider
      data/               ALL editable content lives here
        site.js           address, phone, email, hours, stats, booking time slots
        services.js       services list
        team.js           therapist profiles
        testimonials.js   client quotes
        nav.js            navigation items
      api/client.js       fetch wrapper for the backend (base URL, errors, auth header)
      api/submitForm.js   sends the forms and fetches availability
      hooks/useHashRoute.js  URL routing (/#/services) with back-button support
      styles/
        base.css          colors, fonts, buttons, forms
        components.css    header and footer
        pages.css         hero, services, team, quotes, contact
        admin.css         staff area

## Editing content

Change text in `src/data/*.js`. No page files need to be touched.

## Add a page

1. Create `src/pages/MyPage.jsx` (default export a component).
2. Add it to `PAGES` in `src/App.jsx`.
3. Add `{ id: "mypage", label: "My Page" }` to `src/data/nav.js`.

## Backend

The `server/` folder is an Express + SQLite API (bookings, availability, contact messages,
staff admin). See `server/README.md`. To run everything locally you need two terminals:

    npm run server        # API on http://localhost:4000 (first set up server/.env)
    npm run dev           # React site on http://localhost:5173, /api is proxied to the API

Staff area: open `/#/admin` (or the "Staff login" link in the footer).

In production the site needs `VITE_API_URL` (the deployed API address). Without it, a production
build runs in demo mode and forms send nothing.

## Deploy

Push to GitHub, import the repo on Vercel or Netlify. Build command `npm run build`,
output directory `dist`. Add `VITE_API_URL` in the host's environment settings once the API is deployed.
