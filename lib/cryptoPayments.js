/**
 * Zero-dependency direct-to-Binance EVM crypto payment configuration
 * and on-chain ERC-20 Transfer verifier for WhichAI ($1.00 listing fee).
 *
 * Supported networks share a single 0x... EVM Binance deposit address
 * and have gas fees under $0.01 per transfer.
 */

const ERC20_TRANSFER_TOPIC =
    "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

export const CRYPTO_NETWORKS = {
    bsc: {
        id: "bsc",
        name: "BNB Smart Chain (BEP-20)",
        shortName: "BSC (BEP-20)",
        chainId: 56,
        chainIdHex: "0x38",
        estimatedGas: "< $0.01",
        explorerTxBase: "https://bscscan.com/tx/",
        rpcs: [
            "https://bsc-dataseed.binance.org",
            "https://bsc-dataseed1.defibit.io",
            "https://bsc.drpc.org",
            "https://1rpc.io/bnb",
        ],
        tokens: [
            {
                symbol: "USDT",
                name: "Tether USD (BEP-20)",
                contract: "0x55d398326f99059ff775485246999027b3197955",
                decimals: 18,
            },
            {
                symbol: "USDC",
                name: "USD Coin (BEP-20)",
                contract: "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d",
                decimals: 18,
            },
        ],
    },
    polygon: {
        id: "polygon",
        name: "Polygon PoS",
        shortName: "Polygon",
        chainId: 137,
        chainIdHex: "0x89",
        estimatedGas: "< $0.01",
        explorerTxBase: "https://polygonscan.com/tx/",
        rpcs: [
            "https://polygon.drpc.org",
            "https://1rpc.io/matic",
        ],
        tokens: [
            {
                symbol: "USDT",
                name: "Tether USD (Polygon)",
                contract: "0xc2132d05d31c914a87c6611c10748aeb04b58e8f",
                decimals: 6,
            },
            {
                symbol: "USDC",
                name: "USD Coin Native (Polygon)",
                contract: "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359",
                decimals: 6,
            },
            {
                symbol: "USDC.e",
                name: "USD Coin Bridged (Polygon)",
                contract: "0x2791bca1f2de4661ed88a30c99a7a9449aa84174",
                decimals: 6,
            },
        ],
    },
};

export function isValidEvmAddress(addr) {
    return typeof addr === "string" && /^0x[a-fA-F0-9]{40}$/.test(addr.trim());
}

export function isValidTxHash(hash) {
    return typeof hash === "string" && /^0x[a-fA-F0-9]{64}$/.test(hash.trim());
}

export function getPaymentConfig() {
    const receiverAddress = (process.env.CRYPTO_RECEIVER_ADDRESS || "").trim();
    const configured = isValidEvmAddress(receiverAddress);
    const feeRaw = parseFloat(process.env.LISTING_FEE_USD || "1");
    const feeUsd = Number.isFinite(feeRaw) && feeRaw > 0 ? feeRaw : 1;
    const required =
        configured && String(process.env.CRYPTO_PAYMENT_REQUIRED || "false").toLowerCase() === "true";

    const enabledList = (process.env.CRYPTO_ENABLED_NETWORKS || "bsc,polygon")
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter((s) => Boolean(CRYPTO_NETWORKS[s]));

    const networks = (enabledList.length > 0 ? enabledList : ["bsc", "polygon"]).map((id) => {
        const net = CRYPTO_NETWORKS[id];
        return {
            id: net.id,
            name: net.name,
            shortName: net.shortName,
            chainId: net.chainId,
            chainIdHex: net.chainIdHex,
            estimatedGas: net.estimatedGas,
            explorerTxBase: net.explorerTxBase,
            tokens: net.tokens.map((t) => ({
                symbol: t.symbol,
                name: t.name,
                contract: t.contract,
                decimals: t.decimals,
            })),
        };
    });

    return {
        configured,
        required,
        feeUsd,
        receiverAddress: configured ? receiverAddress : "",
        networks,
    };
}

function unpadAddress(topic) {
    if (!topic || typeof topic !== "string" || topic.length < 42) return "";
    return `0x${topic.slice(-40).toLowerCase()}`;
}

function formatUnits(valueBigInt, decimals) {
    const factor = 10n ** BigInt(decimals);
    const whole = valueBigInt / factor;
    const frac = valueBigInt % factor;
    if (frac === 0n) return `${whole.toString()}.00`;
    const fracStr = frac.toString().padStart(decimals, "0").replace(/0+$/, "");
    return `${whole.toString()}.${fracStr.slice(0, 6)}`;
}

async function rpcCall(rpcs, method, params, timeoutMs = 8000) {
    let lastError = null;
    for (const rpcUrl of rpcs) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeoutMs);
        try {
            const res = await fetch(rpcUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
                signal: ctrl.signal,
            });
            if (!res.ok) {
                lastError = new Error(`RPC HTTP ${res.status}`);
                continue;
            }
            const json = await res.json();
            if (json.error) {
                lastError = new Error(json.error.message || "RPC error");
                continue;
            }
            return json.result;
        } catch (err) {
            lastError = err;
        } finally {
            clearTimeout(timer);
        }
    }
    throw lastError || new Error("All RPC endpoints failed");
}

/**
 * Verify an on-chain ERC-20 USDT/USDC transfer to CRYPTO_RECEIVER_ADDRESS.
 */
export async function verifyErc20Payment({ txHash, networkId, receiverAddress, minAmountUsd }) {
    const cleanHash = String(txHash || "").trim().toLowerCase();
    const net = CRYPTO_NETWORKS[String(networkId || "").trim().toLowerCase()];

    if (!net) {
        return { verified: false, error: "Unsupported network. Choose BSC (BEP-20) or Polygon." };
    }
    if (!isValidTxHash(cleanHash)) {
        return { verified: false, error: "Invalid transaction hash format (expected 0x followed by 64 hex chars)." };
    }
    if (!isValidEvmAddress(receiverAddress)) {
        return { verified: false, error: "Receiver wallet address is not configured on the server." };
    }

    const expectedTo = receiverAddress.trim().toLowerCase();

    try {
        const [receipt, latestBlockHex] = await Promise.all([
            rpcCall(net.rpcs, "eth_getTransactionReceipt", [cleanHash]),
            rpcCall(net.rpcs, "eth_blockNumber", []),
        ]);

        if (!receipt) {
            return {
                verified: false,
                error: "Transaction not found yet on this network. Wait 10–30 seconds for confirmation and verify you selected the right network.",
            };
        }

        if (receipt.status !== "0x1") {
            return { verified: false, error: "Transaction failed / reverted on-chain." };
        }

        const tokenByContract = new Map(net.tokens.map((t) => [t.contract.toLowerCase(), t]));
        // Allow 1% rounding tolerance (e.g. $0.99 passes for a $1.00 listing)
        const minCents = BigInt(Math.max(1, Math.floor(minAmountUsd * 99)));

        const logs = Array.isArray(receipt.logs) ? receipt.logs : [];
        let matched = null;

        for (const log of logs) {
            if (!log?.address || !Array.isArray(log.topics) || log.topics.length < 3) continue;
            if (String(log.topics[0]).toLowerCase() !== ERC20_TRANSFER_TOPIC) continue;

            const token = tokenByContract.get(String(log.address).toLowerCase());
            if (!token) continue;

            const toAddr = unpadAddress(log.topics[2]);
            if (toAddr !== expectedTo) continue;

            const rawValue = BigInt(log.data || "0x0");
            const minRequiredRaw = (10n ** BigInt(token.decimals) * minCents) / 100n;
            if (rawValue >= minRequiredRaw) {
                matched = {
                    token: token.symbol,
                    amount: formatUnits(rawValue, token.decimals),
                    amountRaw: rawValue.toString(),
                    from: unpadAddress(log.topics[1]),
                    to: toAddr,
                    decimals: token.decimals,
                };
                break;
            }
        }

        if (!matched) {
            return {
                verified: false,
                error: `No matching USDT/USDC transfer of at least $${minAmountUsd.toFixed(2)} to our receiving wallet was found in this transaction.`,
            };
        }

        const txBlock = receipt.blockNumber ? parseInt(receipt.blockNumber, 16) : 0;
        const latestBlock = latestBlockHex ? parseInt(latestBlockHex, 16) : txBlock;
        const confirmations = txBlock > 0 ? Math.max(1, latestBlock - txBlock + 1) : 1;

        return {
            verified: true,
            network: net.id,
            networkName: net.shortName,
            txHash: cleanHash,
            token: matched.token,
            amount: matched.amount,
            from: matched.from,
            to: matched.to,
            blockNumber: txBlock,
            confirmations,
            explorerUrl: `${net.explorerTxBase}${cleanHash}`,
        };
    } catch (err) {
        return {
            verified: false,
            error: `Blockchain verification unavailable right now: ${err?.message || "RPC error"}`,
        };
    }
}
