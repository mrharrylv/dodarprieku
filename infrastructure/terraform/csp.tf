# =============================================================================
# Content-Security-Policy (used by the response headers policy in main.tf)
# =============================================================================
# Strict by default: everything same-origin. The widenings, each for one
# reason only:
#
#   map      MapLibre with OpenFreeMap tiles (styles, glyphs and tiles are
#            fetched, so connect-src; sprites and rasters, so img-src), its
#            web worker from a blob: URL (worker-src, child-src for older
#            engines), and Nominatim for the wizard's address search.
#   ga       Google Analytics, only when var.ga_enabled (prod), and the site
#            loads it only after consent.
#   clerk    Sign-in, only when var.clerk_publishable_key is set: Clerk's
#            frontend API host (its script, its API calls and its frames),
#            Cloudflare Turnstile for Clerk's bot protection (script and
#            frame), and img.clerk.com for avatars and provider logos.
#   template image_origins, frame_origins and analytics_origin, as before.

locals {
  map_tiles_origin  = "https://tiles.openfreemap.org"
  map_search_origin = "https://nominatim.openstreetmap.org"

  ga_script_origins  = var.ga_enabled ? ["https://www.googletagmanager.com"] : []
  ga_connect_origins = var.ga_enabled ? ["https://*.google-analytics.com", "https://*.analytics.google.com", "https://www.googletagmanager.com"] : []
  ga_img_origins     = var.ga_enabled ? ["https://*.google-analytics.com", "https://www.googletagmanager.com"] : []

  # The publishable key is pk_<env>_ + base64("<fapi host>$"), often without
  # its "=" padding, which base64decode needs back.
  clerk_enabled          = var.clerk_publishable_key != ""
  clerk_key_b64          = replace(replace(var.clerk_publishable_key, "pk_test_", ""), "pk_live_", "")
  clerk_key_b64_padded   = "${local.clerk_key_b64}${substr("===", 0, (4 - length(local.clerk_key_b64) % 4) % 4)}"
  clerk_fapi_host        = local.clerk_enabled ? trimsuffix(base64decode(local.clerk_key_b64_padded), "$") : ""
  clerk_fapi_origins     = local.clerk_enabled ? ["https://${local.clerk_fapi_host}"] : []
  clerk_turnstile_origin = local.clerk_enabled ? ["https://challenges.cloudflare.com"] : []
  clerk_img_origins      = local.clerk_enabled ? ["https://img.clerk.com"] : []

  csp_directives = [
    "default-src 'self'",
    # Tailwind v4 injects a style element at runtime, and MapLibre sets inline
    # styles on its markers, so styles need 'unsafe-inline'. Scripts do not.
    "style-src 'self' 'unsafe-inline'",
    join(" ", concat(["script-src 'self'"], local.ga_script_origins, local.clerk_fapi_origins, local.clerk_turnstile_origin)),
    join(" ", concat(["img-src 'self' data: blob:", local.map_tiles_origin], var.image_origins, local.ga_img_origins, local.clerk_img_origins)),
    "font-src 'self'",
    join(" ", concat(["frame-src 'self'"], var.frame_origins, local.clerk_fapi_origins, local.clerk_turnstile_origin)),
    join(" ", concat(
      ["connect-src 'self'", local.map_tiles_origin, local.map_search_origin],
      compact([var.analytics_origin]),
      local.ga_connect_origins,
      local.clerk_fapi_origins,
    )),
    "worker-src 'self' blob:",
    "child-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ]

  content_security_policy = join("; ", local.csp_directives)
}
