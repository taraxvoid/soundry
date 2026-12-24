// POST /api/signup on the Cloudflare Worker: verifies the signup form's
// submission, then subscribes the address in Buttondown.

import { isValidEmail, subscribe } from './buttondown'
import {
    SIGNUP_HONEYPOT_FIELD,
    SIGNUP_TURNSTILE_ACTION,
    SIGNUP_TURNSTILE_RESPONSE_FIELD,
} from './signup-fields'
import { verifyTurnstile } from './turnstile'

/** A real signup is an email, a Turnstile token and a honeypot: well under 1 KiB. */
export const MAX_SIGNUP_BODY_BYTES = 8 * 1024

/** The subset of Workers Rate Limiting this handler uses. */
export interface RateLimitBinding {
    limit(options: { key: string }): Promise<{ success: boolean }>
}

export interface SignupEnv {
    BUTTONDOWN_API_KEY?: string
    TURNSTILE_SECRET?: string
    TURNSTILE_HOSTNAMES?: string
    SIGNUP_RATE_LIMIT?: RateLimitBinding
}

export function json(body: Record<string, unknown>, status: number): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    })
}

/**
 * Reads a form body of at most `limit` bytes, so an unauthenticated client
 * cannot make the Worker buffer a huge payload. Returns the error response
 * to send when it is too large (413) or not a form (400).
 */
export async function readLimitedForm(
    request: Request,
    limit: number,
): Promise<FormData | Response> {
    const declared = Number(request.headers.get('Content-Length'))
    if (Number.isFinite(declared) && declared > limit) {
        return json({ ok: false, error: 'request too large' }, 413)
    }
    const chunks: Uint8Array[] = []
    let size = 0
    if (request.body) {
        const reader = request.body.getReader()
        for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            size += value.byteLength
            if (size > limit) {
                await reader.cancel()
                return json({ ok: false, error: 'request too large' }, 413)
            }
            chunks.push(value)
        }
    }
    try {
        return await new Response(new Blob(chunks as BlobPart[]), {
            headers: {
                'Content-Type': request.headers.get('Content-Type') ?? '',
            },
        }).formData()
    } catch {
        return json({ ok: false, error: 'bad request' }, 400)
    }
}

export async function handleSignup(
    request: Request,
    env: SignupEnv,
    fetchImpl: typeof fetch = fetch,
): Promise<Response> {
    if (request.method !== 'POST') {
        return new Response('Method not allowed', {
            status: 405,
            headers: { Allow: 'POST' },
        })
    }

    const ip = request.headers.get('CF-Connecting-IP') ?? undefined
    if (env.SIGNUP_RATE_LIMIT) {
        const { success } = await env.SIGNUP_RATE_LIMIT.limit({
            key: ip ?? 'unknown',
        })
        if (!success)
            return json({ ok: false, error: 'too many requests' }, 429)
    }

    const form = await readLimitedForm(request, MAX_SIGNUP_BODY_BYTES)
    if (form instanceof Response) return form

    // Bots fill the honeypot; pretend success so they do not retry.
    if (String(form.get(SIGNUP_HONEYPOT_FIELD) ?? '').trim() !== '') {
        return json({ ok: true }, 200)
    }

    const verified = await verifyTurnstile({
        token: form.get(SIGNUP_TURNSTILE_RESPONSE_FIELD),
        secret: env.TURNSTILE_SECRET,
        hostnames: env.TURNSTILE_HOSTNAMES,
        action: SIGNUP_TURNSTILE_ACTION,
        remoteIp: ip,
        fetchImpl,
    })
    if (!verified) return json({ ok: false, error: 'verification failed' }, 403)

    const email = String(form.get('email') ?? '').trim()
    if (!isValidEmail(email)) {
        return json({ ok: false, error: 'invalid email' }, 400)
    }

    if (!env.BUTTONDOWN_API_KEY) {
        // Our own misconfiguration, not an upstream failure, so 500.
        console.error('signup: missing BUTTONDOWN_API_KEY')
        return json({ ok: false, error: 'server misconfigured' }, 500)
    }

    try {
        const result = await subscribe({
            email,
            apiKey: env.BUTTONDOWN_API_KEY,
            source: new URL(request.url).hostname,
            fetchImpl,
        })
        if (result === 'rejected') {
            return json({ ok: false, error: 'subscribe rejected' }, 400)
        }
        return json({ ok: true }, 200)
    } catch (err) {
        console.error('signup: subscribe failed', err)
        return json({ ok: false, error: 'subscribe failed' }, 502)
    }
}
