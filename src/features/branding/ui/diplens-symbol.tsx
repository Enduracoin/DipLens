import Svg, { Circle, Path } from 'react-native-svg'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
export function DipLensSymbol({ size = 48 }: { size?: number }) {
  const colors = useDipLensTheme()
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx={42} cy={42} r={29} stroke={colors.primary} strokeWidth={5} fill="none" />
      <Path d="M64 64 L89 89" stroke={colors.primary} strokeWidth={9} strokeLinecap="round" />
      <Path
        d="M21 34 L34 51 L47 43 L59 23"
        stroke={colors.positive}
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  )
}
