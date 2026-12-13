// Modified by The Enduracoin Foundation LLC for DipLens (2026).
import { useState } from 'react'
import { ReviewAccessCard } from '@/features/access/ui/review-access-card'
import { PRIVACY_TEXT, TERMS_TEXT } from '@/features/access/data-access/agreement'
import { Text, TouchableOpacity, View, Linking } from 'react-native'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { DIPLensBrand } from '@/features/branding/data-access/diplens-brand'
import { DipLensPage } from '@/features/branding/ui/diplens-page'
import { DipLensHeader } from '@/features/branding/ui/diplens-header'
import { DipLensFooter } from '@/features/branding/ui/diplens-footer'
import { DipLensLinkCard } from '@/features/branding/ui/diplens-link-card'
import { DipLensCard } from '@/features/branding/ui/diplens-card'
import { ShellUiThemeSwitcher } from '@/features/shell/ui/shell-ui-theme-switcher'
import { ALERT_KINDS } from '@/features/alerts/data-access/alert-preferences'
import { useAlertPreferences } from '@/features/alerts/data-access/use-alert-preferences'

const ruleNames = { decline: 'Significant declines (−8% / 24h)', rise: 'Significant rises (+8% / 24h)', volume: 'Elevated trading volume (2×)', recovery: 'Preliminary recovery' } as const
const sections = [
  { title: 'Market Data & Sources', body: 'Market observations are obtained from CoinGecko / GeckoTerminal using selected Solana USDC pools. News uses CoinGecko publisher headlines and links. Prices are completed-hour observations, not market-wide quotes or executable prices. Rolling participation and news timing have separate limitations. Thin pools may distort relative volume. Headline classifications are rule-based, not independent fact checking or evidence of causation.' },
  { title: 'Privacy & Security', body: PRIVACY_TEXT },
  { title: 'Terms of Use', body: TERMS_TEXT },
  { title: 'About DipLens', body: `${DIPLensBrand.name} — ${DIPLensBrand.tagline}\n${DIPLensBrand.organization}\nApp interface version ${DIPLensBrand.version}. Built for Solana Mobile / Seeker. CoinGecko and GeckoTerminal provide market data; publishers provide news headlines.` },
] as const
export function SettingsFeatureEntry() {
  const c = useDipLensTheme()
  const { preferences, setPreferences, storageError } = useAlertPreferences()
  const [expanded, setExpanded] = useState<string | null>(null)
  const [linkError,setLinkError] = useState(false)
  const muted = {color:c.muted,fontSize: 14,lineHeight:20} as const
  const heading = {color:c.text,fontSize:17,fontWeight:'700'} as const
  return <DipLensPage>
    <DipLensHeader />
    <Text accessibilityRole="header" style={{color:c.text,fontSize:26,fontWeight:'700'}}>Settings</Text>
    <Text style={muted}>PERSONALIZATION</Text>
    <DipLensLinkCard href="/wallet" title="Wallet & Seeker Identity" description="Optional wallet connection and off-chain ownership verification. No wallet is required for market intelligence." icon="wallet-outline" />
    <DipLensCard><Text style={heading}>Appearance</Text><ShellUiThemeSwitcher /></DipLensCard>
    <DipLensCard>
      <Text style={heading}>Alert Preferences</Text>
      <Text style={muted}>In-app only, evaluated from refreshed observations. No push notifications or background monitoring.</Text>
      <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{checked:preferences.watchedOnly}} onPress={()=>setPreferences({...preferences,watchedOnly:!preferences.watchedOnly})} style={{minHeight: 48,justifyContent:'center'}}><Text style={{color:c.primary}}>{preferences.watchedOnly?'✓ ':'○ '}Show watched assets only</Text></TouchableOpacity>
      {ALERT_KINDS.map(kind=><TouchableOpacity key={kind} accessibilityRole="checkbox" accessibilityState={{checked:preferences.kinds.includes(kind)}} onPress={()=>setPreferences({...preferences,kinds:preferences.kinds.includes(kind)?preferences.kinds.filter(k=>k!==kind):[...preferences.kinds,kind]})} style={{minHeight: 48,justifyContent:'center'}}><Text style={{color:c.primary}}>{preferences.kinds.includes(kind)?'✓ ':'○ '}{ruleNames[kind]}</Text></TouchableOpacity>)}
      {storageError?<Text style={{...muted,color:c.caution}}>Preferences could not be saved.</Text>:null}
    </DipLensCard>
    <ReviewAccessCard />
    <Text style={muted}>INFORMATION & PRIVACY</Text>
    {sections.map(section=><DipLensCard key={section.title}>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{expanded:expanded===section.title}} onPress={()=>setExpanded(previous=>previous===section.title?null:section.title)} style={{minHeight: 48,justifyContent:'center'}}><Text style={heading}>{section.title} {expanded===section.title?'−':'+'}</Text></TouchableOpacity>
      {expanded===section.title?<View style={{gap:10}}><Text style={muted}>{section.body}</Text>{section.title==='Market Data & Sources'?<TouchableOpacity accessibilityRole="link" onPress={()=>{setLinkError(false);void Linking.openURL('https://www.coingecko.com/en/api').catch(()=>setLinkError(true))}}><Text style={{color:c.primary,textDecorationLine:'underline'}}>CoinGecko API information</Text></TouchableOpacity>:null}{linkError&&section.title==='Market Data & Sources'?<Text style={muted}>Link unavailable.</Text>:null}</View>:null}
    </DipLensCard>)}
    {__DEV__?<><Text style={muted}>DEVELOPMENT ONLY</Text><DipLensLinkCard href="/settings/cluster" title="Network" description="Development cluster and RPC settings. Select Mainnet to test ownership verification." icon="server-outline" /><DipLensLinkCard href="/tools" title="Wallet actions" description="Development-only signing demonstrations." icon="shield-checkmark-outline" /></>:null}
    <DipLensFooter />
  </DipLensPage>
}
