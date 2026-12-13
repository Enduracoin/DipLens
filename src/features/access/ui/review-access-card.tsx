import { useState, useSyncExternalStore } from 'react'
import { Text, TextInput, TouchableOpacity } from 'react-native'
import { DipLensCard } from '@/features/branding/ui/diplens-card'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { hasReviewCode, normalizeReviewCode, reviewRevision, subscribeReview, validReviewCode } from '../data-access/review-access'
import { removeReview, reviewExpired, saveReview } from '../data-access/secure-review'
export function ReviewAccessCard() {
  const c=useDipLensTheme()
  const [value,setValue]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  useSyncExternalStore(subscribeReview,reviewRevision,reviewRevision)
  const saved=hasReviewCode(), expired=reviewExpired()
  async function activate() {
    if(busy)return
    if(!validReviewCode(normalizeReviewCode(value))){setError('Check the code format and try again.');return}
    setBusy(true);setError('')
    try{await saveReview(value);setValue('')}catch{setError('Could not save review access securely. Please try again.')}finally{setBusy(false)}
  }
  async function clear() {
    if(busy)return
    setBusy(true);setError('')
    try{await removeReview();setValue('')}catch{setError('Could not remove saved access. Try again or clear app data.')}finally{setBusy(false)}
  }
  return <DipLensCard>
    <Text style={{color:c.text,fontSize:19,fontWeight:'700'}}>Review access</Text>
    <Text style={{color:c.muted,fontSize:15,lineHeight:22}}>Enter your privately supplied code once. DipLens saves it using Android secure storage and automatically loads intelligence on launch. No wallet required.</Text>
    <Text accessibilityLiveRegion="polite" style={{color:c.muted,fontSize:14}}>{expired?'Review access period ended.':saved?'Code saved on this device. Access is verified by the server.':'Enter the review code to get started.'}</Text>
    {!saved&&!expired?<>
      <TextInput accessibilityLabel="Review access code" value={value} onChangeText={setValue} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="off" maxLength={80} editable={!busy} placeholder="Review code (16 characters)" placeholderTextColor={c.muted} style={{color:c.text,fontSize:16,borderColor:c.border,borderWidth:1,borderRadius:8,padding:12,minHeight:48}} />
      <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={()=>void activate()} style={{backgroundColor:c.primary,padding:12,minHeight:48,borderRadius:8,alignItems:'center',justifyContent:'center',opacity:busy ? .6 : 1}}><Text style={{color:c.onPrimary,fontWeight:'700',fontSize:15}}>{busy?'Saving…':'Activate and load intelligence'}</Text></TouchableOpacity>
    </>:null}
    {error?<Text accessibilityLiveRegion="polite" style={{color:c.caution,fontSize:14}}>{error}</Text>:null}
    {saved?<TouchableOpacity accessibilityRole="button" disabled={busy} onPress={()=>void clear()} style={{minHeight:48,justifyContent:'center'}}><Text style={{color:c.primary,fontSize:15}}>Clear saved review code</Text></TouchableOpacity>:null}
  </DipLensCard>
}
