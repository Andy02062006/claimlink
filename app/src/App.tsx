import { useState } from "react"
import { Route, Routes } from "react-router-dom"
import { Keypair } from "@stellar/stellar-sdk"
import Claim from "./Claim"
import "./claimlink.css"
import { friendly } from "./friendly"
import { claimLink, token } from "./claimlink"
import { WalletButton } from "./components/WalletButton"
import { useWallet } from "./hooks/useWallet"

function useAction() {
	const [status, setStatus] = useState("")
	const [busy, setBusy] = useState(false)
	const run = async (action: () => Promise<string>) => {
		setBusy(true)
		setStatus("Waiting for your wallet and testnet…")
		try {
			setStatus(await action())
		} catch (e) {
			console.error(e)
			setStatus(friendly(e))
		}
		setBusy(false)
	}
	return { status, busy, run }
}

function Send() {
	const { address } = useWallet()
	const { status, busy, run } = useAction()
	const [amount, setAmount] = useState("1")
	const [sent, setSent] = useState<{ id: string; link: string } | undefined>(
		() => JSON.parse(localStorage.getItem("claimlink") ?? "null") as { id: string; link: string } | undefined,
	)

	const send = () =>
		run(async () => {
			const stroops = BigInt(Math.round(Number(amount) * 1e7))
			const key = Keypair.random()
			const app = await claimLink(address!)
			const tx = await app.send({
				sender: address,
				token,
				amount: stroops,
				link_key: key.rawPublicKey(),
				protected: false,
			})
			const { result } = await tx.signAndSend()
			const id = String(result)
			const payment = { id, link: `${location.origin}/claim#${id}.${key.secret()}` }
			localStorage.setItem("claimlink", JSON.stringify(payment))
			setSent(payment)
			return "Sent. Share the link."
		})

	const cancel = () =>
		run(async () => {
			const app = await claimLink(address!)
			const tx = await app.cancel({ id: BigInt(sent!.id) })
			await tx.signAndSend()
			localStorage.removeItem("claimlink")
			setSent(undefined)
			return "Cancelled. The money is back in your wallet."
		})

	const reset = () => {
		localStorage.removeItem("claimlink")
		setSent(undefined)
	}

	return (
		<>
			<h1>Send a payment link</h1>
			<div className="ticket">
				<div className="part">
					{sent ? (
						<>
							<p className="note">Your link is ready. Anyone who has it can claim, so send it privately.</p>
							<p className="link">{sent.link}</p>
						</>
					) : (
						<label className="amount">
							<input
								inputMode="decimal"
								aria-label="Amount in test USDC"
								value={amount}
								onChange={(e) => setAmount(e.target.value)}
							/>
							USDC
						</label>
					)}
				</div>
				<div className="part tear">
					{sent ? (
						<>
							<button
								className="btn"
								onClick={() =>
									void run(async () => {
										await navigator.clipboard.writeText(sent.link)
										return "Link copied."
									})
								}
							>
								Copy link
							</button>
							<button className="btn quiet" disabled={!address || busy} onClick={cancel}>
								Cancel payment
							</button>
							<button className="btn quiet" disabled={busy} onClick={reset}>
								New payment
							</button>
						</>
					) : (
						<button className="btn" disabled={!address || busy || !(Number(amount) > 0)} onClick={send}>
							{address ? "Create link" : "Connect your wallet first"}
						</button>
					)}
					<p className="note" role="status">{status}</p>
				</div>
			</div>
		</>
	)
}

export default function App() {
	return (
		<main className="page">
			<Routes>
				<Route
					path="/"
					element={
						<>
							<div className="top">ClaimLink <WalletButton /></div>
							<Send />
						</>
					}
				/>
				<Route
					path="/claim"
					element={
						<>
							<div className="top">ClaimLink <span>Testnet demo</span></div>
							<Claim />
						</>
					}
				/>
			</Routes>
		</main>
	)
}
