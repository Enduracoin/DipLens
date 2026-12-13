import { useState, type PropsWithChildren } from 'react'
import { Text, TouchableOpacity } from 'react-native'
import { createMMKV } from 'react-native-mmkv'
import { DipLensPage } from '@/features/branding/ui/diplens-page'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { AGREEMENT_VERSION, PRIVACY_TEXT, TERMS_TEXT, agreementAccepted } from '../data-access/agreement'
const key='accepted-version'
const storage=(()=>{try{return createMMKV({id:'diplens-agreement'})}catch{return null}})()
function previouslyAccepted(){try{return agreementAccepted(storage?.getString(key))}catch{return false}}
export function AgreementGate({children}:PropsWithChildren){
  const c=useDipLensTheme()
  const [accepted,setAccepted]=useState(previouslyAccepted)
  const [checked,setChecked]=useState(false)
  const [error,setError]=useState(false)
  if(accepted)return <>{children}</>
  return <DipLensPage>
    <Text accessibilityRole="header" style={{color:c.text,fontSize:24,fontWeight:'700'}}>Welcome to DipLens</Text>
    <Text style={{color:c.muted,fontSize:15,lineHeight:22}}>Review the terms and privacy notice before continuing.</Text>
    <Text accessibilityRole="header" style={{color:c.text,fontSize:18,fontWeight:'700'}}>Terms of Use</Text>
    <Text style={{color:c.text,fontSize:16,lineHeight:24}}>{TERMS_TEXT}</Text>
    <Text accessibilityRole="header" style={{color:c.text,fontSize:18,fontWeight:'700'}}>Privacy & Security</Text>
    <Text style={{color:c.text,fontSize:16,lineHeight:24}}>{PRIVACY_TEXT}</Text>
    <Text style={{color:c.muted}}>Agreement version: {AGREEMENT_VERSION}. You can leave the app without accepting.</Text>
    <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{checked}} onPress={()=>setChecked(v=>!v)} style={{minHeight: 48,justifyContent:'center'}}><Text style={{color:c.primary}}>{checked?'✓ ':'○ '}I accept the Terms of Use and acknowledge the Privacy & Security notice.</Text></TouchableOpacity>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{disabled:!checked}} disabled={!checked} onPress={()=>{try{if(!storage)throw Error('Storage unavailable');storage.set(key,AGREEMENT_VERSION);setAccepted(true)}catch{setError(true)}}} style={{padding:14,borderRadius:8,backgroundColor:c.primary,opacity:checked?1:0.5,alignItems:'center'}}><Text style={{color:c.onPrimary,fontWeight:'700'}}>Accept and continue</Text></TouchableOpacity>
    {error?<Text style={{color:c.caution}}>Could not save acceptance. Please try again.</Text>:null}
  </DipLensPage>
}
