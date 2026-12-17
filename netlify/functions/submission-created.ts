// Netlify runs a function named `submission-created` after every verified
// Netlify Forms submission (no dashboard webhook needed). Email signups are
// forwarded to Buttondown; every other form is ignored here.
// Requires the BUTTONDOWN_API_KEY environment variable.
// The Cloudflare Worker does the same in src/lib/signup.ts.

import { isValidEmail, subscribe } from '../../src/lib/buttondown'
import { SIGNUP_HONEYPOT_FIELD } from '../../src/lib/signup-fields'

const SIGNUP_FORM = 'email-signup'

interface FunctionEvent {
    body: string | null
}

interface SubmissionPayload {
    payload?: {
        form_name?: string
        data?: Record<string, string | undefined>
    }
}

const respond = (statusCode: number, message: string) => ({
    statusCode,
    body: JSON.stringify({ message }),
})

export const handler = async (event: FunctionEvent) => {
    let submission: SubmissionPayload
    try {
        submission = JSON.parse(event.body ?? '')
    } catch {
        return respond(400, 'Invalid payload')
    }

    const { form_name: formName, data = {} } = submission.payload ?? {}
    if (formName !== SIGNUP_FORM) return respond(200, 'Ignored')

    // Bots fill the honeypot; pretend success so they do not retry.
    if (new Map(Object.entries(data)).get(SIGNUP_HONEYPOT_FIELD)) {
        return respond(200, 'Ignored')
    }

    const email = data.email?.trim() ?? ''
    if (!isValidEmail(email)) return respond(400, 'Invalid email address')

    const apiKey = process.env.BUTTONDOWN_API_KEY
    if (!apiKey) {
        console.error('Missing BUTTONDOWN_API_KEY environment variable')
        return respond(500, 'Configuration error')
    }

    try {
        const result = await subscribe({
            email,
            apiKey,
            source: 'soundryomaha.org',
        })
        if (result === 'subscribed') return respond(200, 'Subscribed')
        if (result === 'already-subscribed') {
            return respond(200, 'Already subscribed')
        }
        return respond(400, 'Subscribe failed')
    } catch (error) {
        console.error('Subscription error:', error)
        return respond(502, 'Subscribe failed')
    }
}
