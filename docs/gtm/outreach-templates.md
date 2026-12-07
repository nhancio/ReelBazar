# Rava GTM - Outreach Templates

Copy-paste scripts for the first 90 days. Replace every `[bracketed]` field, and make the
first line specific to the person - a generic DM gets ignored.

Operating rules:

- 30 creator DMs a day, personalized. 10 brand emails a day. One follow-up max, then stop.
- Track everything: `handle | followers | sent | replied | signed up | first deal` and
  `brand | contact | pilot? | stage`.
- Never buy followers, never mass-DM, never pitch a brand before you have creators with
  real numbers.

---

## 1. Creator DM - Instagram, first touch

```
Hey [name] - love your [specific: ethnic-wear styling / thrift hauls]. I'm Nithin, building Rava, a fashion creator x brand deals platform.

I ran your account through our value calculator: ~₹[X]/reel, ₹[Y]/post. Your card: rava.one/myvalue?handle=[handle]

We're taking 50 founding fashion creators (free). Brands come to you, payouts are escrowed. Want the invite?
```

## 2. Creator follow-up - 48h later, then stop

```
Hey [name], one bump then I'll stop 🙏 Your value card is still up: rava.one/myvalue?handle=[handle]. If you want brand matches this month, reply "in" and I'll set you up in 5 minutes.
```

## 3. Founding creator welcome - after they say "in"

```
You're in, [name] - Founding Creator #N of 50.

Your card: rava.one/myvalue?handle=[handle]
Your login: app.rava.one (pick "Influencer" at onboarding)

You get: verified rate card, brand matches, Conductor drafts your pitches, escrowed payouts. We ask: post your value card once + give feedback in week 1. Deal?
```

## 4. Value-card caption - for creators to post

```
My Instagram is apparently worth ₹[X]/month 😳 rate card says ₹[reel] per reel. What's yours? rava.one/myvalue
```

## 5. Creator -> brand pitch - the template creators send

This is the brand-inbound engine: every pitch should point the brand at Rava.

```
Subject: [Creator] x [Brand] - 1 reel + 3 stories

Hi [Brand team],

I'm [Creator] (@[handle]) - I make [niche] content for [audience size] people.

I'd love to make one reel for [product/collection]:
- 1x reel (15-30s), 3x stories, link in bio for 7 days
- Package rate: ₹[X]
- [followers] followers · [ER]% engagement · ~[views] avg views

Rate card: rava.one/myvalue?handle=[handle]

If it fits, reply with the brief and I'll start this week.

[Creator]
```

## 6. Brand pilot email

```
Subject: 5 fashion creators for [Brand]'s next drop - free pilot

Hi [name],

I'm Nithin, founder of Rava (rava.one). We match fashion brands with micro-creators and handle outreach, deliverables and escrowed payouts.

We're running 5 free pilot activations this month. For [Brand], I'd shortlist 5 creators in [category] (5k-50k followers, verified stats) and you approve the shortlist before anyone reaches out.

Reply with your next launch date and I'll send a shortlist in 48 hours. 15 min if easier: [cal link]

Nithin
Rava · rava.one
```

## 7. Agency email

```
Subject: Free creator shortlists for every brand you manage

Hi [name],

Rava (rava.one) gives agencies one dashboard for creator discovery, outreach and payouts across all your brand clients. You keep the client relationship; we do matching and paperwork.

Want a free pilot on one brand? Send me a client brief and I'll return a verified-creator shortlist in 48h.

Nithin, Rava
```

## 8. Conductor re-engagement - WhatsApp, day 3

```
[name], 2 new [niche] campaigns match you this week. Want me to draft the pitches? Reply YES and I'll send them for your approval.
```

## 9. Brand inbound form message

The `/forbrands` page posts to the existing `/api/v1/contact` endpoint, which stores the
lead in Firestore (`contactMessages`). The form message is composed as:

```
Brand: [brand]

[what they need]

Referred by creator: @[ref]
Source: rava.one/forbrands?ref=[ref]
```

When email sending is connected (Composio or the backend mail integration), notify
`nithindidigam@nhancio.com` on every new contact message and send the brand a short
auto-reply with a booking link.
