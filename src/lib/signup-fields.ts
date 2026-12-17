// Shared between the signup form (client) and the Worker's /api/signup
// handler, so the two cannot drift apart. Keep this module free of
// server-only imports: it ships in the client bundle.

/** Turnstile action the widget is rendered with and Siteverify must report. */
export const SIGNUP_TURNSTILE_ACTION = 'signup'

/** Form field carrying the Turnstile token (Turnstile's own default name). */
export const SIGNUP_TURNSTILE_RESPONSE_FIELD = 'cf-turnstile-response'

/** Honeypot input name, the same one Netlify Forms is told about. */
export const SIGNUP_HONEYPOT_FIELD = 'bot-field'
