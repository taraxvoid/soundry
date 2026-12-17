import { describe, expect, it, vi } from 'vitest'
import { handler as netlifyHandler } from '../netlify/functions/submission-created'
import { handleSignup, type SignupEnv } from '../src/lib/signup'
import worker from '../src/worker'

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const BUTTONDOWN = 'https://api.buttondown.com/v1/subscribers'

const env: SignupEnv = {
    BUTTONDOWN_API_KEY: 'bd-key',
    TURNSTILE_SECRET: 'ts-secret',
    TURNSTILE_HOSTNAMES: 'omahasoundry.org, soundryomaha.org',
}

const verdict = {
    success: true,
    action: 'signup',
    hostname: 'omahasoundry.org',
}

function fakeFetch({
    siteverify = verdict as unknown,
    buttondown = new Response('{}', { status: 201 }),
}: {
    siteverify?: unknown
    buttondown?: Response
} = {}) {
    return vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
        const url = String(input)
        if (url === SITEVERIFY) return Response.json(siteverify)
        if (url === BUTTONDOWN) return buttondown.clone()
        throw new Error(`unexpected fetch ${url}`)
    })
}

function signupRequest(
    fields: Record<string, string>,
    init: RequestInit = {},
): Request {
    return new Request('https://omahasoundry.org/api/signup', {
        method: 'POST',
        body: new URLSearchParams(fields),
        headers: { 'CF-Connecting-IP': '203.0.113.7' },
        ...init,
    })
}

const valid = {
    email: 'listener@example.com',
    'cf-turnstile-response': 'token',
}

describe('handleSignup', () => {
    it('verifies Turnstile, then subscribes the address in Buttondown', async () => {
        const fetchImpl = fakeFetch()
        const res = await handleSignup(signupRequest(valid), env, fetchImpl)

        expect(res.status).toBe(200)
        expect(await res.json()).toEqual({ ok: true })

        const [verifyCall, subscribeCall] = fetchImpl.mock.calls
        expect(String(verifyCall?.[0])).toBe(SITEVERIFY)
        const verifyBody = verifyCall?.[1]?.body as URLSearchParams
        expect(verifyBody.get('secret')).toBe('ts-secret')
        expect(verifyBody.get('remoteip')).toBe('203.0.113.7')

        expect(String(subscribeCall?.[0])).toBe(BUTTONDOWN)
        const init = subscribeCall?.[1] as RequestInit
        expect((init.headers as Record<string, string>).Authorization).toBe(
            'Token bd-key',
        )
        expect(JSON.parse(String(init.body))).toEqual({
            email_address: 'listener@example.com',
            tags: ['website'],
            metadata: { source: 'omahasoundry.org' },
        })
    })

    it('treats an existing subscriber as success', async () => {
        const fetchImpl = fakeFetch({
            buttondown: Response.json(
                { code: 'email_already_exists' },
                { status: 400 },
            ),
        })
        const res = await handleSignup(signupRequest(valid), env, fetchImpl)
        expect(res.status).toBe(200)
    })

    it('rejects a GET', async () => {
        const res = await handleSignup(
            new Request('https://omahasoundry.org/api/signup'),
            env,
            fakeFetch(),
        )
        expect(res.status).toBe(405)
    })

    it('drops a filled honeypot silently, without calling anything', async () => {
        const fetchImpl = fakeFetch()
        const res = await handleSignup(
            signupRequest({ ...valid, 'bot-field': 'spam' }),
            env,
            fetchImpl,
        )
        expect(res.status).toBe(200)
        expect(fetchImpl).not.toHaveBeenCalled()
    })

    it.each([
        ['an unsuccessful verdict', { ...verdict, success: false }],
        ['another action', { ...verdict, action: 'contact' }],
        ['an unlisted hostname', { ...verdict, hostname: 'evil.example' }],
        ['a non-object answer', null],
    ])('fails closed on %s', async (_name, siteverify) => {
        const fetchImpl = fakeFetch({ siteverify })
        const res = await handleSignup(signupRequest(valid), env, fetchImpl)
        expect(res.status).toBe(403)
        expect(fetchImpl).toHaveBeenCalledTimes(1)
    })

    it('fails closed without a token or a secret', async () => {
        const fetchImpl = fakeFetch()
        const noToken = await handleSignup(
            signupRequest({ email: valid.email }),
            env,
            fetchImpl,
        )
        expect(noToken.status).toBe(403)

        const noSecret = await handleSignup(
            signupRequest(valid),
            { ...env, TURNSTILE_SECRET: undefined },
            fetchImpl,
        )
        expect(noSecret.status).toBe(403)
        expect(fetchImpl).not.toHaveBeenCalled()
    })

    it('rejects an invalid email after verification', async () => {
        const fetchImpl = fakeFetch()
        const res = await handleSignup(
            signupRequest({ ...valid, email: 'not-an-email' }),
            env,
            fetchImpl,
        )
        expect(res.status).toBe(400)
        expect(fetchImpl).toHaveBeenCalledTimes(1)
    })

    it('answers 500 when the Buttondown key is missing', async () => {
        const res = await handleSignup(
            signupRequest(valid),
            { ...env, BUTTONDOWN_API_KEY: undefined },
            fakeFetch(),
        )
        expect(res.status).toBe(500)
    })

    it('answers 502 when Buttondown fails', async () => {
        const fetchImpl = fakeFetch({
            buttondown: new Response('oops', { status: 503 }),
        })
        const res = await handleSignup(signupRequest(valid), env, fetchImpl)
        expect(res.status).toBe(502)
    })

    it('answers 413 for an oversized body', async () => {
        const res = await handleSignup(
            signupRequest({ ...valid, padding: 'x'.repeat(10_000) }),
            env,
            fakeFetch(),
        )
        expect(res.status).toBe(413)
    })

    it('answers 429 when the rate limit is exhausted', async () => {
        const limit = vi.fn(async () => ({ success: false }))
        const fetchImpl = fakeFetch()
        const res = await handleSignup(
            signupRequest(valid),
            { ...env, SIGNUP_RATE_LIMIT: { limit } },
            fetchImpl,
        )
        expect(res.status).toBe(429)
        expect(limit).toHaveBeenCalledWith({ key: '203.0.113.7' })
        expect(fetchImpl).not.toHaveBeenCalled()
    })
})

describe('worker', () => {
    const assets = {
        fetch: vi.fn(async () => new Response('asset')),
    }

    it('404s unknown /api paths and passes everything else to assets', async () => {
        const workerEnv = { ...env, ASSETS: assets }
        const missing = await worker.fetch(
            new Request('https://omahasoundry.org/api/nope'),
            workerEnv,
        )
        expect(missing.status).toBe(404)

        const page = await worker.fetch(
            new Request('https://omahasoundry.org/events'),
            workerEnv,
        )
        expect(await page.text()).toBe('asset')
    })
})

describe('netlify submission-created', () => {
    const event = (data: Record<string, string>, form = 'email-signup') => ({
        body: JSON.stringify({ payload: { form_name: form, data } }),
    })

    it('ignores other forms and filled honeypots', async () => {
        expect((await netlifyHandler(event({}, 'other'))).statusCode).toBe(200)
        expect(
            (await netlifyHandler(event({ email: 'a@b.co', 'bot-field': 'x' })))
                .statusCode,
        ).toBe(200)
    })

    it('rejects an invalid email', async () => {
        expect(
            (await netlifyHandler(event({ email: 'nope' }))).statusCode,
        ).toBe(400)
    })
})
