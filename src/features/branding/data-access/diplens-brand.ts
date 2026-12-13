export const DIPLensBrand = {
  name: 'DipLens',

  tagline: 'Intelligent Market Awareness',

  headline: 'Clarity in uncertain markets.',

  organization: 'The Enduracoin Foundation LLC',

  version: '1.0.3',

  description: 'Market intelligence, meaningful insights, and evidence-based awareness.',

  walletPolicy: 'Wallet connectivity is optional. DipLens does not initiate cryptocurrency transactions.',
} as const

export const DipLensColors = {
  dark: {
    background: '#0B1422',
    surface: '#172538',
    surfaceElevated: '#1D3047',
    border: '#304259',

    primary: '#40C7E8',
    onPrimary: '#0B1422',

    text: '#F4F8FF',
    muted: '#9AB2C8',

    positive: '#6CE6AB',
    negative: '#EE8585',
    caution: '#E5BC70',
  },

  light: {
    background: '#F3F6FA',
    surface: '#FFFFFF',
    surfaceElevated: '#EAF0F6',
    border: '#D6E0EA',

    primary: '#006E8A',
    onPrimary: '#FFFFFF',

    text: '#14263A',
    muted: '#52677C',

    positive: '#08784E',
    negative: '#B83040',
    caution: '#8A5B00',
  },
} as const

export type DipLensColorPalette = {
  readonly [Key in keyof typeof DipLensColors.dark]: string
}
