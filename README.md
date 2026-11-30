# FONTE

## Development

Install dependencies and run the React site locally:

```sh
npm install
npm run dev
```

The early-access forms save signups to the site record store and send an email
notification through Web3Forms. If either service is unavailable, the other can
still capture the signup; when the site record store is unavailable, its
fallback signup list lasts only for the current page session. Configure
`VITE_WEB3FORMS_ACCESS_KEY` in `.env` (see `.env.example`) before building or
deploying:

```sh
npm run build
```

Deploy the generated `dist/` directory. Vite includes the Web3Forms access key
in the browser bundle, as required for client-side Web3Forms submissions; treat
it as a public key and configure any available domain restrictions in Web3Forms.