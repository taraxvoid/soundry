// voidflow settings for this repo; `kind` picks the defaults: https://github.com/taraxvoid/voidflow/blob/main/docs/config.md

import type { VoidflowConfig } from '@taraxvoid/voidflow/config'

export default {
    kind: 'site',
    cloudflare: {
        account: '693896a43ae625d7fe802037384cea34',
        // The prod Worker and omahasoundry.org from wrangler.jsonc env.prod.
        envs: [{ env: 'prod' }],
    },
} satisfies VoidflowConfig
