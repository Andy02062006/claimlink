# ClaimLink

Send money as a link, and take it back before it's claimed.

A Stellar dApp built on a Soroban escrow contract.

## What works today (testnet, test XLM)
- **Send:** lock funds and get a shareable link
- **Claim:** the recipient connects a wallet and claims once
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
- The recipient needs a funded Stellar wallet
- Prototype only, not audited

## Next
- Passkey wallets and sponsored fees
- Email code for larger payments (the contract check exists; the server doesn't yet)
- USDC
