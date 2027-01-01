# ClaimLink

Send money as a link, and take it back before it's claimed.

**Live demo (testnet):** https://claimlink-pied.vercel.app

A Stellar dApp built on a Soroban escrow contract.

## What works today (testnet, test USDC)
- **Send:** lock funds and get a shareable link
- **Claim:** the recipient claims once with a passkey, no wallet extension needed
- **Cancel:** the sender takes the money back before it's claimed

Contract: `CAG6SVZ5CJOL7I4W6BTZULKYIDOWG2CBN5BLCVTFMX4EG7CORF7JAT37`

## Run it
```
npm install
cd app && npx vite
```

## Test the contract
```
cargo test -p claimlink
```

## Limitations
- Anyone who gets the link first can claim it
- The recipient can receive but can't yet send from the passkey wallet
- A Friendbot account pays claim fees (testnet only)
- Prototype only, not audited

## Next
- Sponsored fees for production
- Email code for larger payments (the contract check exists; the server doesn't yet)
- Spending from the passkey wallet
