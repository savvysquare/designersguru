# Guru Card

- [ ] Create secure card schema, settings, seed services and transactional credit rules
- [ ] Add member application, PIN sessions, funding, purchase and admin edge functions
- [ ] Build public `/card` landing and application experience
- [ ] Build `/card/:code` digital card, funding, shop, history and PNG download
- [ ] Build `/card/admin` management tabs and camera scan charging
- [ ] Add focused rule tests and verify member/admin flows

## Selected security findings

- [x] Validate public lead and brief submissions
- [x] Tighten selected table access and limit public service reads to active rows
- [ ] Confirm private handling for brief uploads before changing existing file access
- [x] Re-scan and update only the requested findings; nine are cleared

## Public domain privacy

- [x] Remove the public team-profile link hosted on a Lovable-branded address
- [x] Confirm the exact custom domain: designers.guru
- [ ] Connect designers.guru to the published site (blocked by the current Free plan)
- [x] Update canonical, social, sitemap and robots URLs to designers.guru
- [ ] Verify the custom domain is live and primary after connection

## Edge function deployment

- [x] Deploy `diy-design` unchanged and confirm deployment
