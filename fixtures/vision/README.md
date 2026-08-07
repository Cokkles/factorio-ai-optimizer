# Phase 6 vision fixtures

This directory is the versioned evaluation-corpus contract. Committed images
must be synthetic or deliberately redacted and must have a manifest entry with
resolution, UI scale, world zoom, provenance, supported expectations, and facts
that must remain unknown.

The two starter SVGs exercise scale, crop, structure, tooltip, and explicit-
unknown behavior without storing a player's save name, account information,
factory names, chat, desktop, or other private evidence.

Real acceptance captures remain local. If a real crop is ever approved for Git,
remove names and unrelated UI first, document the redaction in the manifest,
and verify that the crop cannot be connected back to a private save or session.

These synthetic fixtures verify pipeline behavior; they do not by themselves
calibrate real-game confidence. The Windows acceptance checklist supplies that
separate in-game gate across multiple resolutions and zoom levels.
