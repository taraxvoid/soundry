// Adds a subscriber to the Buttondown list. Shared by the Netlify
// `submission-created` function and the Cloudflare Worker's /api/signup, so
// both hosts subscribe people the same way while the site runs on both.
// Double opt-in and the welcome email are configured in Buttondown.

const BUTTONDOWN_URL = 'https://api.buttondown.com/v1/subscribers'

export type SubscribeResult = 'subscribed' | 'already-subscribed' | 'rejected'
// 'rejected': Buttondown refused the address (4xx), so retrying won't help.
// Network errors and 5xx answers throw instead.

export async function subscribe({
    email,
    apiKey,
    source,
    fetchImpl = fetch,
}: {
    email: string
    apiKey: string
    /** Recorded in the subscriber's metadata: the site the signup came from. */
    source: string
    fetchImpl?: typeof fetch
}): Promise<SubscribeResult> {
    const response = await fetchImpl(BUTTONDOWN_URL, {
        method: 'POST',
        headers: {
            Authorization: `Token ${apiKey}`,
            'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
            email_address: email,
            tags: ['website'],
            metadata: { source },
        }),
    })

    if (response.ok) return 'subscribed'

    const error = await response.json().catch(() => ({}))
    // Re-submitting an existing address is not a failure.
    if (error?.code === 'email_already_exists') return 'already-subscribed'

    console.error('Buttondown API error:', response.status, error)
    if (response.status < 500) return 'rejected'
    throw new Error(`Buttondown ${response.status}`)
}

const MAX_EMAIL_LENGTH = 254
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isValidEmail(email: string): boolean {
    return email.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(email)
}
