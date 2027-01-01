export function friendly(e: unknown) {
	const text = e instanceof Error ? e.message : JSON.stringify(e)
	if (text.includes("Contract, #2"))
		return "This payment was already claimed or cancelled."
	if (/declin|reject|denied|NotAllowed/i.test(text))
		return "You cancelled the approval. Try again when you’re ready."
	if (/trustline|balance/i.test(text))
		return "Your wallet doesn’t have enough USDC."
	return "That didn’t work. Check your connection and try again."
}
