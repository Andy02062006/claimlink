import { useState } from "react"
import { Route, Routes } from "react-router-dom"
import { Keypair } from "@stellar/stellar-sdk"
import Claim from "./Claim"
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
			setStatus(e instanceof Error ? e.message : JSON.stringify(e))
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

	return (
		<>
			<h1>Send money as a link</h1>
			<label>
				Amount (test USDC){" "}
				<input value={amount} onChange={(e) => setAmount(e.target.value)} />
			</label>{" "}
			<button disabled={!address || busy || !(Number(amount) > 0)} onClick={send}>
				Create link
			</button>
			{sent && (
				<>
					<p style={{ wordBreak: "break-all" }}>{sent.link}</p>
					<button onClick={() => void navigator.clipboard.writeText(sent.link)}>
						Copy link
					</button>{" "}
					<button disabled={busy} onClick={cancel}>
						Cancel payment
					</button>
				</>
			)}
			<p>{status}</p>
		</>
	)
}

export default function App() {
	return (
		<main style={{ maxWidth: 520, margin: "2rem auto", padding: "0 1rem" }}>
			<Routes>
				<Route
					path="/"
					element={
						<>
							<WalletButton />
							<Send />
						</>
					}
				/>
				<Route path="/claim" element={<Claim />} />
			</Routes>
		</main>
	)
}
