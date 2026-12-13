import { DipLensColors, type DipLensColorPalette } from '@/features/branding/data-access/diplens-brand'

import { useTheme } from '@/features/shell/data-access/use-theme'

export function useDipLensTheme(): DipLensColorPalette {
  const { isDark } = useTheme()

  return isDark ? DipLensColors.dark : DipLensColors.light
}
