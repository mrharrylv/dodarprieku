/// <reference types="vite/client" />

/**
 * Build-time configuration.
 *
 * Everything here is PUBLIC: Vite inlines it into the bundle. Never add a
 * secret. Every entry is optional; `config/env.ts` validates them and treats an
 * absent or malformed value as "feature off".
 */
interface ImportMetaEnv {
  /** Canonical origin, e.g. https://example.com */
  readonly VITE_SITE_URL?: string
  /** HTTPS endpoint that records consent decisions. */
  readonly VITE_CONSENT_ENDPOINT?: string
  /**
   * Visit-statistics endpoint. Unset: `ANALYTICS_ENDPOINT` in `site.ts`
   * (HA Group's CRM). `off`: no statistics at all.
   */
  readonly VITE_ANALYTICS_ENDPOINT?: string
  /** GA4 measurement id (`G-...`). Only the prod environment sets it; GA loads after consent. */
  readonly VITE_GA_MEASUREMENT_ID?: string
  /**
   * Clerk publishable key (`pk_test_...` or `pk_live_...`). Public by design:
   * it names the Clerk instance, it grants nothing. Unset: sign-in is off
   * (a dev server falls back to the local `Dev <email>` sign-in).
   */
  readonly VITE_CLERK_PUBLISHABLE_KEY?: string
  /**
   * Overrides the `style` in `site.config.json`. For previewing a style in CI
   * without a commit; the committed file is the source of truth.
   */
  readonly VITE_SITE_STYLE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/**
 * The year the build ran, from `vite.config.ts`. `CopyrightYear` renders it
 * while hydrating, so a prerendered footer and the browser agree.
 */
declare const __BUILD_YEAR__: number

/**
 * Eight hex digits of the share card's content hash, or '' when
 * public/og-image.png is missing. From `vite.config.ts`; see `shareImagePath`.
 */
declare const __SHARE_IMAGE_VERSION__: string
