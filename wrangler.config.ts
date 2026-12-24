import { defineWranglerConfig } from 'wrangler/experimental-config'

export default defineWranglerConfig((ctx) => {
    switch (ctx.mode) {
        case 'prod': {
            return {
                assetsDirectory: './dist',
            }
        }
        default: {
            return {
                assetsDirectory: './dist',
            }
        }
    }
})
