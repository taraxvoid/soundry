import { bindings, defineConfig } from 'cf/config'

/**
 * Secret-like files were detected but not read or migrated: .env.example. Only `secrets.required` entries are migrated.
 * @see https://developers.cloudflare.com/workers/configuration/secrets/
 */

/**
 * Wrangler environments are selected through ctx.mode and the cf --mode flag.
 * @see https://developers.cloudflare.com/workers/wrangler/environments/
 */

export default defineConfig((ctx) => {
    switch (ctx.mode) {
        case 'prod': {
            return {
                accountId: '693896a43ae625d7fe802037384cea34',
                worker: {
                    name: 'soundry-prod',
                    compatibilityDate: '2026-12-01',
                    entrypoint: 'src/worker.ts',
                    assets: {
                        notFoundHandling: '404-page',
                        runWorkerFirst: ['/api/*'],
                    },
                    domains: ['soundryomaha.org', 'omahasoundry.org'],
                    env: {
                        TURNSTILE_HOSTNAMES: bindings.text(
                            'omahasoundry.org, soundryomaha.org',
                        ),
                        BUTTONDOWN_API_KEY: bindings.secret(),
                        TURNSTILE_SECRET: bindings.secret(),
                        SIGNUP_RATE_LIMIT: bindings.rateLimit({
                            namespace: '1001',
                            simple: {
                                limit: 5,
                                period: 60,
                            },
                        }),
                        ASSETS: bindings.assets(),
                    },
                },
            }
        }
        default: {
            return {
                accountId: '693896a43ae625d7fe802037384cea34',
                worker: {
                    name: 'soundry',
                    compatibilityDate: '2026-12-01',
                    entrypoint: 'src/worker.ts',
                    assets: {
                        notFoundHandling: '404-page',
                        runWorkerFirst: ['/api/*'],
                    },
                    env: {
                        ASSETS: bindings.assets(),
                    },
                },
            }
        }
    }
})
