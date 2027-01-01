import { networkPassphrase, rpcUrl } from "@stellar-scaffold/app-lib"
import {
	BASE_FEE,
	Keypair,
	Operation,
	TransactionBuilder,
	contract,
	rpc,
	xdr,
} from "@stellar/stellar-sdk"
import { useEffect, useState } from "react"
import { IndexedDBStorage, SmartAccountKit } from "smart-account-kit"
import { claimLink } from "./claimlink"
import { friendly } from "./friendly"

const server = new rpc.Server(rpcUrl)

const kit = new SmartAccountKit({
	rpcUrl,
	networkPassphrase,
	accountWasmHash:
		"c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1",
	webauthnVerifierAddress:
		"CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F",
	storage: new IndexedDBStorage(),
	indexerUrl: false,
})

// Testnet only: a throwaway account from Friendbot pays the fees, so the
// recipient needs no XLM. A real app would use a fee sponsor instead.
async function feePayer() {
	const key = Keypair.random()
	const res = await fetch(
		`https://friendbot.stellar.org?addr=${key.publicKey()}`,
	)
	if (!res.ok) throw new Error("Friendbot is busy. Try again.")
	return key
}

async function createPasskeyWallet(fee: Keypair) {
	const wallet = await kit.createWallet("ClaimLink", "ClaimLink user", {
		autoSubmit: false,
	})
	const payload = wallet.relayerPayload
	if (!payload) throw new Error("Could not prepare the wallet")
	const tx = new TransactionBuilder(await server.getAccount(fee.publicKey()), {
		fee: BASE_FEE,
		networkPassphrase,
	})
		.addOperation(
			Operation.invokeHostFunction({
				func: xdr.HostFunction.fromXDR(payload.func, "base64"),
				auth: payload.auth.map((a) =>
					xdr.SorobanAuthorizationEntry.fromXDR(a, "base64"),
				),
			}),
		)
		.setTimeout(60)
		.build()
	const ready = await server.prepareTransaction(tx)
	ready.sign(fee)
	const sent = await server.sendTransaction(ready)
	const done = await server.pollTransaction(sent.hash, { attempts: 20 })
	if (done.status !== "SUCCESS") throw new Error("Wallet creation failed")
	return wallet.contractId
}

export default function Claim() {
	const [id = "", secret = ""] = location.hash.slice(1).split(".")
	const [amount, setAmount] = useState<string>()
	const [status, setStatus] = useState("Checking the payment…")
	const [busy, setBusy] = useState(false)
	const [wallet, setWallet] = useState<string>()

	useEffect(() => {
		void (async () => {
			try {
				const app = await claimLink()
				const { result } = await app.get({ id: BigInt(id) })
				setAmount(String(Number(result.amount) / 1e7))
				setStatus("")
			} catch (e) {
				console.error(e)
				setStatus("This payment isn’t available. It may be claimed or cancelled.")
			}
		})()
	}, [id])

	const claim = async () => {
		setBusy(true)
		try {
			setStatus("Setting up…")
			const key = Keypair.fromSecret(secret)
			const fee = await feePayer()
			setStatus("Confirm with your fingerprint or face…")
			const to =
				localStorage.getItem("claimlink-wallet") ??
				(await createPasskeyWallet(fee))
			localStorage.setItem("claimlink-wallet", to)
			setStatus("Claiming…")
			const signer = contract.basicNodeSigner(fee, networkPassphrase)
			const app = await claimLink(fee.publicKey(), signer.signTransaction)
			const { result: message } = await app.message({
				kind: "claim",
				id: BigInt(id),
				to,
			})
			const tx = await app.claim({
				id: BigInt(id),
				to,
				link_sig: key.sign(message),
				approval: undefined,
			})
			await tx.signAndSend()
			setWallet(to)
			setStatus("Claimed. The money is in your new wallet.")
		} catch (e) {
			console.error(e)
			setStatus(friendly(e))
		}
		setBusy(false)
	}

	return (
		<>
			<h1>{wallet ? "Payment received" : "You’ve received a payment"}</h1>
			<div className="ticket">
				<div className="part">
					<div className="amount">
						<b>{amount ?? "–"}</b> test USDC
					</div>
				</div>
				<div className="part tear">
					{amount && !wallet && (
						<button className="btn" disabled={busy} onClick={claim}>
							Claim with a passkey
						</button>
					)}
					{wallet && (
						<a className="btn" href={`https://stellar.expert/explorer/testnet/contract/${wallet}`} target="_blank" rel="noreferrer">
							View your wallet
						</a>
					)}
					<p className="note" role="status">
						{status || "No app or seed phrase needed. Use your fingerprint or face."}
					</p>
				</div>
			</div>
		</>
	)
}
