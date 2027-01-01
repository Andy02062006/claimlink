import { networkPassphrase, rpcUrl, signTransaction } from "@stellar-scaffold/app-lib"
import { contract } from "@stellar/stellar-sdk"

const contractId = "CAG6SVZ5CJOL7I4W6BTZULKYIDOWG2CBN5BLCVTFMX4EG7CORF7JAT37"
// Testnet USDC contract
export const token = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA"

export const claimLink = async (publicKey?: string, sign = signTransaction) =>
	(await contract.Client.from({
		contractId,
		networkPassphrase,
		rpcUrl,
		publicKey,
		signTransaction: sign,
	})) as any
