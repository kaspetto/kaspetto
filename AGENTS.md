# Kaspetto repository instructions

## Analytics coverage for site changes

All public GitHub Pages HTML documents under this repository must include exactly one shared analytics script:

```html
<script defer src="/kaspetto/analytics.js"></script>
```

Insert it before the closing head tag (or closing body if a document has no head). The opt-out and privacy page, analytics-privacy.html, is deliberately excluded. Do not include any private dashboard link or secret. The shared tracker discovers project directories automatically; no manual project registration is needed for ordinary ASCII slug project directories. It counts page visits, links and control interactions, and approximate active time without sending entered text, query strings, full referrers or form values. Always preserve the existing tracking script when changing an HTML page; if generating new pages, include it in the template. Before publishing, check that every added or modified HTML page has one script reference. A separate hourly coverage check repairs accidental omissions.
