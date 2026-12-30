'use client';
import React, { useState } from 'react';
import axios from 'axios';
import { FiCheckCircle, FiCopy, FiShield, FiAlertCircle, FiExternalLink, FiLoader } from 'react-icons/fi';

function encodeErc20Transfer(toAddress, amountBigInt) {
    // ERC-20 transfer(address,uint256) selector: 0xa9059cbb
    const cleanTo = toAddress.toLowerCase().replace(/^0x/, '').padStart(64, '0');
    const cleanAmount = amountBigInt.toString(16).padStart(64, '0');
    return `0xa9059cbb${cleanTo}${cleanAmount}`;
}

function usdToTokenUnits(feeUsd, decimals) {
    const cents = BigInt(Math.round(feeUsd * 100));
    return (10n ** BigInt(decimals) * cents) / 100n;
}

const CHAIN_ADD_PARAMS = {
    bsc: {
        chainId: '0x38',
        chainName: 'BNB Smart Chain',
        nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
        rpcUrls: ['https://bsc-dataseed.binance.org'],
        blockExplorerUrls: ['https://bscscan.com'],
    },
    polygon: {
        chainId: '0x89',
        chainName: 'Polygon Mainnet',
        nativeCurrency: { name: 'POL', symbol: 'POL', decimals: 18 },
        rpcUrls: ['https://polygon.drpc.org'],
        blockExplorerUrls: ['https://polygonscan.com'],
    },
};

export default function CryptoPaymentBox({ config, onVerified, verifiedPayment }) {
    const networks = config?.networks || [];
    const [selectedNetId, setSelectedNetId] = useState(networks[0]?.id || 'bsc');
    const selectedNet = networks.find((n) => n.id === selectedNetId) || networks[0];
    const [selectedTokenSymbol, setSelectedTokenSymbol] = useState(selectedNet?.tokens?.[0]?.symbol || 'USDT');
    const selectedToken =
        selectedNet?.tokens?.find((t) => t.symbol === selectedTokenSymbol) || selectedNet?.tokens?.[0];

    const [txHash, setTxHash] = useState('');
    const [copied, setCopied] = useState(false);
    const [verifying, setVerifying] = useState(false);
    const [payingWallet, setPayingWallet] = useState(false);
    const [error, setError] = useState('');

    if (!config?.configured || !selectedNet) return null;

    const handleSelectNetwork = (net) => {
        setSelectedNetId(net.id);
        setSelectedTokenSymbol(net.tokens?.[0]?.symbol || 'USDT');
        setError('');
    };

    const copyAddress = async () => {
        try {
            await navigator.clipboard.writeText(config.receiverAddress);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setError('Could not copy automatically. Please copy the address manually.');
        }
    };

    const verifyHash = async (hashToVerify, netId = selectedNet.id) => {
        const clean = String(hashToVerify || '').trim();
        if (!clean) {
            setError('Please enter your transaction hash (starts with 0x).');
            return;
        }
        setVerifying(true);
        setError('');
        try {
            const { data } = await axios.post('/api/payments/verify', {
                network: netId,
                txHash: clean,
            });
            if (data?.ok && data?.payment) {
                onVerified(data.payment);
            } else {
                setError(data?.error || 'Could not verify transaction.');
            }
        } catch (err) {
            setError(err?.response?.data?.error || 'Verification failed. Double-check the network and tx hash.');
        } finally {
            setVerifying(false);
        }
    };

    const payWithBrowserWallet = async () => {
        if (typeof window === 'undefined' || !window.ethereum) {
            setError('No browser wallet detected (MetaMask, Trust, Coinbase, Rabby). Send directly from Binance or any wallet and paste the transaction hash below.');
            return;
        }
        if (!selectedToken) return;

        setPayingWallet(true);
        setError('');
        try {
            const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
            const from = accounts?.[0];
            if (!from) throw new Error('No wallet account connected.');

            // Switch network automatically (or add it if missing)
            try {
                await window.ethereum.request({
                    method: 'wallet_switchEthereumChain',
                    params: [{ chainId: selectedNet.chainIdHex }],
                });
            } catch (switchErr) {
                if (switchErr?.code === 4902 && CHAIN_ADD_PARAMS[selectedNet.id]) {
                    await window.ethereum.request({
                        method: 'wallet_addEthereumChain',
                        params: [CHAIN_ADD_PARAMS[selectedNet.id]],
                    });
                } else {
                    throw switchErr;
                }
            }

            const amountRaw = usdToTokenUnits(config.feeUsd, selectedToken.decimals);
            const data = encodeErc20Transfer(config.receiverAddress, amountRaw);

            const hash = await window.ethereum.request({
                method: 'eth_sendTransaction',
                params: [
                    {
                        from,
                        to: selectedToken.contract,
                        data,
                    },
                ],
            });

            if (hash) {
                setTxHash(hash);
                // Give RPC a few seconds to index the receipt, then verify
                setTimeout(() => verifyHash(hash, selectedNet.id), 4000);
            }
        } catch (err) {
            if (err?.code === 4001) {
                setError('Transaction cancelled in wallet.');
            } else {
                setError(err?.message || 'Wallet payment failed. You can also send manually and paste the tx hash.');
            }
        } finally {
            setPayingWallet(false);
        }
    };

    if (verifiedPayment?.verified) {
        return (
            <section className="p-6 md:p-8 rounded-[28px] bg-emerald-500/10 border border-emerald-500/30 space-y-3">
                <div className="flex items-center gap-3 text-emerald-300 font-black text-lg">
                    <FiCheckCircle className="text-2xl shrink-0" />
                    <span>Payment Verified — Ready to Submit!</span>
                </div>
                <p className="text-sm text-emerald-100/90">
                    Confirmed <strong>{verifiedPayment.amount} {verifiedPayment.token}</strong> on{' '}
                    <strong>{verifiedPayment.networkName}</strong> ({verifiedPayment.confirmations} confirmation(s)).
                </p>
                <a
                    href={verifiedPayment.explorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-300 hover:underline break-all"
                >
                    <span>Tx: {verifiedPayment.txHash}</span>
                    <FiExternalLink className="shrink-0" />
                </a>
            </section>
        );
    }

    return (
        <section className="space-y-6 p-6 md:p-8 bg-slate-900/70 border border-amber-500/20 rounded-[28px]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/5 pb-5">
                <div className="space-y-1">
                    <h3 className="text-2xl font-black text-white flex items-center gap-2.5">
                        <span className="p-2 bg-amber-500/10 rounded-lg text-amber-400">
                            <FiShield />
                        </span>
                        Anti-Spam Listing Fee
                    </h3>
                    <p className="text-sm text-slate-400">
                        One-time payment verified directly on-chain (prevents automated spam bots).
                    </p>
                </div>
                <div className="text-left md:text-right">
                    <div className="text-3xl font-black text-white">${config.feeUsd.toFixed(2)}</div>
                    <div className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                        USDT / USDC • No middleman fees
                    </div>
                </div>
            </div>

            {/* Network selector */}
            <div className="space-y-2.5">
                <label className="text-xs font-black text-slate-500 uppercase tracking-widest block">
                    1. Choose Low-Fee Network
                </label>
                <div className="grid sm:grid-cols-2 gap-3">
                    {networks.map((net) => {
                        const active = net.id === selectedNet.id;
                        return (
                            <button
                                key={net.id}
                                type="button"
                                onClick={() => handleSelectNetwork(net)}
                                className={`p-3.5 rounded-2xl border text-left transition-all ${
                                    active
                                        ? 'bg-blue-600/20 border-blue-500 text-white'
                                        : 'bg-slate-950/70 border-white/10 text-slate-400 hover:border-white/25'
                                }`}
                            >
                                <div className="text-sm font-black">{net.shortName}</div>
                                <div className="text-[11px] font-medium opacity-80 mt-0.5">
                                    Gas {net.estimatedGas} • {net.tokens.map((t) => t.symbol).join('/')}
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Token selector */}
            {selectedNet.tokens.length > 1 && (
                <div className="flex items-center gap-2 flex-wrap">
                    {selectedNet.tokens.map((tok) => (
                        <button
                            key={tok.symbol}
                            type="button"
                            onClick={() => setSelectedTokenSymbol(tok.symbol)}
                            className={`px-4 py-1.5 rounded-xl text-xs font-black border transition-all ${
                                selectedTokenSymbol === tok.symbol
                                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                                    : 'bg-slate-950 text-slate-300 border-white/10 hover:border-white/25'
                            }`}
                        >
                            {tok.symbol}
                        </button>
                    ))}
                </div>
            )}

            {/* Receiving wallet + exact amount */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-white/10 space-y-3">
                <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-bold uppercase tracking-wider">
                        2. Send exactly {config.feeUsd.toFixed(2)} {selectedToken?.symbol} on {selectedNet.shortName}
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <code className="flex-1 text-xs sm:text-sm font-mono text-cyan-300 break-all bg-slate-900/90 px-3 py-2.5 rounded-xl border border-white/5">
                        {config.receiverAddress}
                    </code>
                    <button
                        type="button"
                        onClick={copyAddress}
                        className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors"
                    >
                        {copied ? <FiCheckCircle className="text-emerald-400" /> : <FiCopy />}
                        <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                </div>
                <button
                    type="button"
                    onClick={payWithBrowserWallet}
                    disabled={payingWallet}
                    className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-black text-sm flex items-center justify-center gap-2 transition-colors"
                >
                    {payingWallet && <FiLoader className="animate-spin" />}
                    <span>
                        Pay ${config.feeUsd.toFixed(2)} {selectedToken?.symbol} with Connected Wallet (MetaMask / Trust / Coinbase)
                    </span>
                </button>
                <p className="text-[11px] text-slate-500 text-center">
                    Sending from Binance, OKX, Bybit, or mobile wallet? Transfer directly to the address above and paste your transaction hash below.
                </p>
            </div>

            {/* Verify tx hash */}
            <div className="space-y-2.5">
                <label className="text-xs font-black text-slate-500 uppercase tracking-widest block">
                    3. Verify Transaction Hash
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                    <input
                        value={txHash}
                        onChange={(e) => setTxHash(e.target.value)}
                        placeholder="0x... (paste your confirmed transaction hash)"
                        className="flex-1 bg-slate-950 border border-white/10 rounded-xl px-4 py-3 text-sm font-mono text-white focus:border-blue-500 focus:outline-none"
                    />
                    <button
                        type="button"
                        onClick={() => verifyHash(txHash, selectedNet.id)}
                        disabled={verifying || !txHash.trim()}
                        className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-sm flex items-center justify-center gap-2 shrink-0 transition-colors"
                    >
                        {verifying && <FiLoader className="animate-spin" />}
                        <span>{verifying ? 'Checking Chain...' : 'Verify Payment'}</span>
                    </button>
                </div>
            </div>

            {error && (
                <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-200 text-xs font-medium flex items-start gap-2">
                    <FiAlertCircle className="text-red-400 text-base shrink-0 mt-0.5" />
                    <span>{error}</span>
                </div>
            )}
        </section>
    );
}
