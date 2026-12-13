import { useState } from 'react'
import { Text, TouchableOpacity } from 'react-native'
import { address, getPublicKeyFromAddress, signatureBytes, verifySignature } from '@solana/kit'
import type { useMobileWallet } from '@wallet-ui/react-native-kit'
import { DipLensCard } from '@/features/branding/ui/diplens-card'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { acquireWalletRequest } from '../util/wallet-request-guard'
import { ownershipMessage, verifyOwnershipProof } from '../util/ownership-challenge'

export function WalletOwnershipVerification({ walletAddress, signMessages }: { walletAddress: string; signMessages: ReturnType<typeof useMobileWallet>['signMessages'] }) {
  const c = useDipLensTheme()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<'none' | 'verified' | 'failed'>('none')
  async function verify() {
    const release = acquireWalletRequest()
    if (!release) return
    setBusy(true)
    setResult('none')
    try {
      const issuedAt = Date.now()
      const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')
      const message = new TextEncoder().encode(ownershipMessage(walletAddress, nonce, issuedAt))
      const payload = await signMessages(message)
      if (!payload) throw Error('No signed payload')
      const key = await getPublicKeyFromAddress(address(walletAddress))
      const valid = await verifyOwnershipProof({ message, payload: new Uint8Array(payload), issuedAt, clock: Date.now, verify: (signature, bytes) => verifySignature(key, signatureBytes(signature), bytes) })
      setResult(valid ? 'verified' : 'failed')
    } catch { setResult('failed') }
    finally { release(); setBusy(false) }
  }
  return <DipLensCard>
    <Text style={{color:c.text,fontSize:18,fontWeight:'700'}}>Verify wallet ownership</Text>
    <Text style={{color:c.muted,lineHeight:19}}>Optionally sign a unique, short-lived off-chain message in your wallet. DipLens checks the signature locally against this address. No transaction, approval, transfer or fee is requested.</Text>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{disabled:busy,busy}} disabled={busy} onPress={()=>void verify()} style={{backgroundColor:c.primary,borderRadius:10,padding:14,alignItems:'center',opacity:busy ? .6 : 1}}>
      <Text style={{color:c.onPrimary,fontWeight:'700'}}>{busy?'Awaiting wallet…':'Verify wallet ownership'}</Text>
    </TouchableOpacity>
    <Text accessibilityLiveRegion="polite" style={{color:result==='verified'?c.positive:result==='failed'?c.caution:c.muted}}>{result==='verified'?'Ownership verified for this address in this view.':result==='failed'?'Ownership not verified. Request cancelled, expired or unsupported, or signature invalid.':'Not verified in this view.'}</Text>
    <Text style={{color:c.muted,fontSize:12}}>This is not identity verification or a persistent login. Signatures are not stored by this feature.</Text>
  </DipLensCard>
}
