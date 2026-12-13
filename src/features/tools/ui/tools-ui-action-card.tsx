// Modified by The Enduracoin Foundation LLC for DipLens (2026).
import { type ReactNode, useState } from 'react'
import { View } from 'react-native'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useToast } from 'heroui-native/toast'

import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'
import { classifyWalletError, getWalletErrorCode } from '@/features/wallet/util/classify-wallet-error'
import { acquireWalletRequest } from '@/features/wallet/util/wallet-request-guard'

export type ToolsActionStatus = {
  description: string
  status: 'danger' | 'success'
  title: string
}

export function ToolsUiActionCard({
  actionLabel,
  defaultText,
  description,
  isLoading,
  onSubmit,
  renderExtra,
  title,
}: {
  actionLabel: string
  defaultText: string
  description: string
  isLoading: boolean
  onSubmit(text: string): Promise<ToolsActionStatus>
  renderExtra?: (text: string) => ReactNode
  title: string
}) {
  const { toast } = useToast()

  const [status, setStatus] = useState<ToolsActionStatus | null>(null)

  const [text, setText] = useState(defaultText)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const busy = isLoading || isSubmitting
  const submitDisabled = !text.trim() || busy

  async function handleSubmit() {
    const value = text.trim()

    if (!value || busy) {
      return
    }

    const release = acquireWalletRequest()

    if (!release) {
      return
    }

    setIsSubmitting(true)
    setStatus(null)

    try {
      if (__DEV__) {
        console.info('[DipLens Wallet] Action started:', title)
      }

      const result = await onSubmit(value)

      setStatus(result)

      if (__DEV__) {
        console.info('[DipLens Wallet] Action succeeded:', title)
      }
    } catch (error) {
      const outcome = classifyWalletError(error)

      if (__DEV__) {
        console.info('[DipLens Wallet] Action ended:', title, outcome, getWalletErrorCode(error))
      }

      if (outcome === 'cancelled' || outcome === 'not-signed') {
        return
      }

      if (outcome === 'not-authorized') {
        toast.show({
          label: 'Authorization unavailable',
          description: 'No signing authorization was granted.',
          duration: 4000,
          placement: 'bottom',
          variant: 'default',
        })

        return
      }

      setStatus({
        description: 'The wallet could not complete the request. No successful signing result was received.',
        status: 'danger',
        title: `${title} unavailable`,
      })
    } finally {
      release()
      setIsSubmitting(false)
    }
  }

  return (
    <Card className="w-full gap-3 p-4">
      <Card.Body className="gap-4">
        <View className="gap-1">
          <Card.Title className="text-xl font-bold">{title}</Card.Title>

          <Card.Description className="leading-relaxed">{description}</Card.Description>
        </View>

        {renderExtra?.(text)}

        <Input
          autoCapitalize="none"
          editable={!busy}
          onChangeText={(value) => {
            setText(value)
            setStatus(null)
          }}
          placeholder="Text"
          value={text}
        />

        {status ? (
          <View className="gap-2">
            <ToolsUiStatusAlert {...status} />

            <Button size="sm" variant="outline" onPress={() => setStatus(null)}>
              Dismiss
            </Button>
          </View>
        ) : null}

        <Button isDisabled={submitDisabled} variant="outline" onPress={() => void handleSubmit()}>
          {busy ? 'Working...' : actionLabel}
        </Button>
      </Card.Body>
    </Card>
  )
}
