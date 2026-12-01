/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Clerk's publishable key (pk_test_... or pk_live_...); empty locally. */
  readonly VITE_CLERK_PUBLISHABLE_KEY?: string
}
