/** Temporary development-only integration. Remove before release. */
import { useEffect, useRef, useState } from 'react'
import { AppState, Text, TouchableOpacity, View } from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { DipLensCard } from '@/features/branding/ui/diplens-card'
import { fetchSnapshot, type PreviewSnapshot } from '@/features/markets/data-access/client'
import { presentSnapshot } from '@/features/markets/data-access/presentation'

const ORIGIN = 'http://10.0.2.2:8787'
const IDENTITY = { assetId: 'solana:' + '4'.repeat(44), pool: '3'.repeat(44), side: 'base' } as const

export function DipLensSyntheticMarketCard() {
  if (!__DEV__) return null
  return <SyntheticMarketCard />
}

function SyntheticMarketCard() {
  const c = useDipLensTheme()
  const [snapshot, setSnapshot] = useState<PreviewSnapshot | null>(null)
  const [status, setStatus] = useState('Ready to load fictional observations.')
  const [busy, setBusy] = useState(false)
  const [details, setDetails] = useState(false)
  const mounted = useRef(false)
  const generation = useRef({ value: 0 })
  const inFlight = useRef(false)

  useEffect(() => {
    mounted.current = true
    const requestState = generation.current
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        requestState.value++
        setSnapshot(null)
        setDetails(false)
        setStatus('Refresh after returning to the app.')
      }
    })
    return () => {
      mounted.current = false
      requestState.value++
      sub.remove()
    }
  }, [])

  async function refresh() {
    if (!__DEV__ || inFlight.current || !mounted.current) return
    inFlight.current = true
    const request = ++generation.current.value
    setSnapshot(null)
    setDetails(false)
    setBusy(true)
    setStatus('Loading fictional observations…')
    try {
      const result = await fetchSnapshot(ORIGIN, IDENTITY, 'synthetic')
      if (!mounted.current || generation.current.value !== request) return
      setSnapshot(result)
      setStatus('Local analytical snapshot validated.')
    } catch (error) {
      if (mounted.current && generation.current.value === request) {
        console.info('[DipLens Preview] Request failed:', error instanceof Error ? error.message : 'Unknown error')
        setStatus('Sample unavailable. Check the local server and emulator connection. No data displayed.')
      }
    } finally {
      inFlight.current = false
      if (mounted.current) setBusy(false)
    }
  }

  const p = snapshot ? presentSnapshot(snapshot) : null
  const metrics = p
    ? [
        ['24h pool volume', p.volume],
        ['Relative volume (vs previous 24h)', p.relative],
        ['3h price change', p.momentum],
        ['Recovery from 24h closing low', p.recovery],
        ['Pool reserve (observation time unknown)', p.reserve],
      ]
    : []

  return (
    <DipLensCard>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ color: c.muted, fontSize: 12, fontWeight: '600', letterSpacing: 1 }}>MARKET INTELLIGENCE</Text>
        <Ionicons name="pulse-outline" color={c.primary} size={24} />
      </View>
      <Text style={{ color: c.caution, fontSize: 12, fontWeight: '700' }}>DEVELOPMENT ONLY · FICTIONAL DATA</Text>
      <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>Fictional sample token</Text>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        activeOpacity={0.75}
        onPress={() => void refresh()}
      >
        <View
          style={{
            backgroundColor: c.primary,
            padding: 12,
            borderRadius: 10,
            alignItems: 'center',
            opacity: busy ? 0.6 : 1,
          }}
        >
          <Text style={{ color: c.onPrimary, fontWeight: '700', fontSize: 15 }}>
            {busy ? 'Loading…' : 'Refresh sample'}
          </Text>
        </View>
      </TouchableOpacity>
      <Text accessibilityLiveRegion="polite" style={{ color: c.muted, fontSize: 13, lineHeight: 19 }}>
        {status}
      </Text>
      {p && snapshot ? (
        <>
          <View style={{ gap: 4, borderTopWidth: 1, borderColor: c.border, paddingTop: 12 }}>
            <Text style={{ color: c.muted, fontSize: 12 }}>Completed-hour close · not current quote</Text>
            <Text style={{ color: c.text, fontSize: 32, fontWeight: '700' }}>{p.price}</Text>
            <Text
              style={{
                color: snapshot.change24hPct < 0 ? c.negative : snapshot.change24hPct > 0 ? c.positive : c.text,
                fontWeight: '600',
                fontSize: 18,
              }}
            >
              {p.change} / 24h
            </Text>
            <Text style={{ color: c.caution, fontWeight: '600', fontSize: 17 }}>{p.event}</Text>
            <Text style={{ color: c.muted, fontSize: 14, lineHeight: 20 }}>{p.rebound}</Text>
          </View>
          {metrics.map(([label, value]) => (
            <View
              key={label}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                borderBottomWidth: 1,
                borderColor: c.border,
                paddingBottom: 8,
              }}
            >
              <Text style={{ color: c.muted, fontSize: 13, flex: 1 }}>{label}</Text>
              <Text style={{ color: c.text, fontSize: 14, fontWeight: '600', flexShrink: 1, textAlign: 'right' }}>
                {value}
              </Text>
            </View>
          ))}
          <Text style={{ color: c.muted, fontSize: 12 }}>Observation (UTC): {p.asOf}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ expanded: details }}
            onPress={() => setDetails((v) => !v)}
          >
            <View
              style={{
                borderWidth: 1,
                borderColor: c.border,
                borderRadius: 10,
                padding: 12,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text style={{ color: c.primary, fontWeight: '600' }}>
                {details ? 'Hide evidence details' : 'Explore supporting evidence'}
              </Text>
              <Ionicons name={details ? 'chevron-up' : 'chevron-down'} color={c.primary} size={18} />
            </View>
          </TouchableOpacity>
          {details ? (
            <View style={{ gap: 8 }}>
              <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>Evidence coverage and limitations</Text>
              {[...new Set([...snapshot.flags, ...p.gaps])].map((flag) => (
                <Text key={flag} style={{ color: c.muted, fontSize: 13, lineHeight: 19 }}>
                  {flag}
                </Text>
              ))}
              <Text style={{ color: c.muted, fontSize: 12 }}>Fixture retrieval (UTC): {p.retrievedAt}</Text>
            </View>
          ) : null}
          <Text style={{ color: c.caution, fontSize: 12, lineHeight: 18 }}>{snapshot.attribution}</Text>
        </>
      ) : null}
    </DipLensCard>
  )
}
